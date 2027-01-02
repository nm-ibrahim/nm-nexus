import {
  AIProviderManager,
  AIProviderRegistry,
  AIProviderRouter,
  AIProviderHealthMonitor,
  AIExecutionService,
  ModelCapabilityResolver,
  MockAIProvider,
  OpenAICompatibleProvider,
} from "@nm-nexus/core";

import { TauriCredentialResolver } from "./tauriCredentialResolver";

import type {
  AIModel,
  AIProvider,
  AIRequest,
  AIResponse,
  ProviderHealth,
} from "@nm-nexus/core";

import { memoryManager } from "./memoryService";
import { knowledgeManager } from "./knowledgeService";
import { settingsService } from "./settingsService";
import { modelConfigurationService } from "./modelConfigurationService";

class AIProviderService {
  private registry = new AIProviderRegistry();
  private manager = new AIProviderManager(this.registry);
  private router = new AIProviderRouter(this.registry);
  private healthMonitor = new AIProviderHealthMonitor(this.registry);
  private credentialResolver = new TauriCredentialResolver();
  private capabilityResolver = new ModelCapabilityResolver();
  private startupInitialization?: Promise<void>;
  private discoveredModels = new Map<string, AIModel[]>();

  private trustedModelCapabilities = new Map<
    string,
    {
      providerCapabilities?: string[];
      catalogueCapabilities?: string[];
    }
  >();

  private discoveryErrors = new Map<string, string>();

  private executionService = new AIExecutionService(
    this.router,
    this.manager,
    this.healthMonitor,
    memoryManager,
    knowledgeManager,
  );

  constructor() {
    this.registry.register(new MockAIProvider());

    this.registry.register(
      new OpenAICompatibleProvider({
        provider: {
          id: "openai-compatible",
          name: "OpenAI Compatible",
          type: "custom",
          status: "disconnected",
          enabled: true,
          baseUrl: "https://api.openai.com/v1",
          models: [
            {
              id: "gpt-4o-mini",
              name: "GPT-4o mini",
              providerId: "openai-compatible",
              capabilities: ["text", "code", "reasoning"],
              capabilitySource: "catalogue",
              isAvailable: true,
            },
          ],
        },
        baseUrl: "https://api.openai.com/v1",
        credentialResolver: this.credentialResolver,
        credentialRef: "openai-compatible-api-key",
      }),
    );
  }

  async initializePreferredProvider(): Promise<void> {
    if (!this.startupInitialization) {
      this.startupInitialization = this.activatePreferredProvider().catch(
        (error: unknown) => {
          this.startupInitialization = undefined;
          throw error;
        },
      );
    }

    return this.startupInitialization;
  }

  private async activatePreferredProvider(): Promise<void> {
    const autoConnect =
      await settingsService.getAutoConnectPreferredAIProvider();

    if (!autoConnect) {
      return;
    }

    const preferredProviderId = await settingsService.getPreferredAIProvider();

    if (!preferredProviderId) {
      return;
    }

    await this.connectProvider(preferredProviderId);
  }

  getProviders(): AIProvider[] {
    return this.manager.getAllProviders().map((adapter) => ({
      ...adapter.provider,
      models: [...adapter.provider.models],
    }));
  }

  async connectMockProvider(): Promise<AIProvider[]> {
    const providerId = "mock-provider";

    await this.manager.initializeProvider(providerId, {
      providerId,
    });

    await this.manager.connectProvider(providerId);

    try {
      await this.discoverProviderModels(providerId);
    } catch {
      // The provider is connected, but model discovery failed.
    }

    return this.getProviders();
  }

  async connectProvider(providerId: string): Promise<AIProvider[]> {
    await this.manager.initializeProvider(providerId, {
      providerId,
      credentialRef:
        providerId === "openai-compatible"
          ? "openai-compatible-api-key"
          : undefined,
    });

    await this.manager.connectProvider(providerId);

    if (providerId === "openai-compatible") {
      const health = await this.healthMonitor.checkProviderHealth(providerId);

      if (health.status !== "connected") {
        throw new Error(
          health.lastError ?? `Provider connection failed: ${health.status}.`,
        );
      }
    }

    try {
      await this.discoverProviderModels(providerId);
    } catch {
      // The provider is connected, but model discovery failed.
    }

    return this.getProviders();
  }

  async saveProviderCredential(
    providerId: string,
    credential: string,
  ): Promise<void> {
    if (providerId !== "openai-compatible") {
      throw new Error("Unsupported provider.");
    }

    if (!credential.trim()) {
      throw new Error("Credential cannot be empty.");
    }

    await this.disconnectProvider(providerId);

    await this.credentialResolver.setCredential(
      "openai-compatible-api-key",
      credential,
    );
  }

  async deleteProviderCredential(providerId: string): Promise<void> {
    if (providerId !== "openai-compatible") {
      throw new Error("Unsupported provider.");
    }

    await this.disconnectProvider(providerId);

    await this.credentialResolver.deleteCredential("openai-compatible-api-key");
  }

  async hasProviderCredential(providerId: string): Promise<boolean> {
    if (providerId !== "openai-compatible") {
      return false;
    }

    const credential = await this.credentialResolver.getCredential(
      "openai-compatible-api-key",
    );

    return Boolean(credential);
  }

  async disconnectProvider(providerId: string): Promise<AIProvider[]> {
    await this.manager.disconnectProvider(providerId);
    return this.getProviders();
  }

  async checkProviderHealth(providerId: string): Promise<ProviderHealth> {
    return this.healthMonitor.checkProviderHealth(providerId);
  }

  async discoverProviderModels(providerId: string): Promise<AIModel[]> {
    const adapter = this.registry.get(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" is not registered.`);
    }

    if (!adapter.discoverModels) {
      return [];
    }

    try {
      const discoveredModels = await adapter.discoverModels();
      const savedConfigurations =
        await modelConfigurationService.getAll(providerId);

      const resolvedModels = discoveredModels.map((discoveredModel) => {
        const savedConfiguration = savedConfigurations.find(
          (configuration) => configuration.modelId === discoveredModel.id,
        );

        const existingModel = adapter.provider.models.find(
          (model) => model.id === discoveredModel.id,
        );

        const capabilityKey = `${providerId}:${discoveredModel.id}`;

        let trustedCapabilities =
          this.trustedModelCapabilities.get(capabilityKey);

        if (!trustedCapabilities) {
          trustedCapabilities = {
            providerCapabilities:
              existingModel?.capabilitySource === "provider"
                ? [...existingModel.capabilities]
                : undefined,
            catalogueCapabilities:
              existingModel?.capabilitySource === "catalogue"
                ? [...existingModel.capabilities]
                : undefined,
          };

          if (
            trustedCapabilities.providerCapabilities !== undefined ||
            trustedCapabilities.catalogueCapabilities !== undefined
          ) {
            this.trustedModelCapabilities.set(
              capabilityKey,
              trustedCapabilities,
            );
          }
        }

        const resolvedModel = this.capabilityResolver.resolve(discoveredModel, {
          manualOverride: savedConfiguration
            ? {
                capabilities: savedConfiguration.capabilities,
                enabled: savedConfiguration.overrideEnabled,
              }
            : undefined,
          providerCapabilities: trustedCapabilities.providerCapabilities,
          catalogueCapabilities: trustedCapabilities.catalogueCapabilities,
        });

        return {
          ...resolvedModel,
          costPer1kTokens:
            savedConfiguration?.costPer1kTokens ??
            existingModel?.costPer1kTokens,
        };
      });

      adapter.provider.models = resolvedModels;

      this.discoveredModels.set(providerId, resolvedModels);
      this.discoveryErrors.delete(providerId);

      return [...resolvedModels];
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Model discovery failed.";

      this.discoveryErrors.set(providerId, message);

      throw error;
    }
  }

  getDiscoveredModels(providerId?: string): AIModel[] {
    if (providerId) {
      return [...(this.discoveredModels.get(providerId) ?? [])];
    }

    return [...this.discoveredModels.values()].flat();
  }

  getModelDiscoveryError(providerId: string): string | undefined {
    return this.discoveryErrors.get(providerId);
  }

  async generateResponse(
    providerId: string,
    request: Omit<AIRequest, "modelId">,
    projectId?: string,
  ): Promise<AIResponse> {
    const result = await this.executionService.execute({
      taskType: "general",
      projectId,
      messages: request.messages,
      preferredProviderId: providerId,
      temperature: request.temperature,
      maxTokens: request.maxTokens,
      signal: request.signal,
    });

    return result.response;
  }
}

export const aiProviderService = new AIProviderService();
