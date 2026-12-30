import {
  AIProviderManager,
  AIProviderRegistry,
  AIProviderRouter,
  AIProviderHealthMonitor,
  AIExecutionService,
  MockAIProvider,
} from "@nm-nexus/core";

import type {
  AIProvider,
  AIRequest,
  AIResponse,
  ProviderHealth,
} from "@nm-nexus/core";

import { memoryManager } from "./memoryService";
import { knowledgeManager } from "./knowledgeService";

class AIProviderService {
  private registry = new AIProviderRegistry();
  private manager = new AIProviderManager(this.registry);
  private router = new AIProviderRouter(this.registry);
  private healthMonitor = new AIProviderHealthMonitor(this.registry);

  private executionService = new AIExecutionService(
    this.router,
    this.manager,
    this.healthMonitor,
    memoryManager,
    knowledgeManager,
  );

  constructor() {
    this.registry.register(new MockAIProvider());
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

    return this.getProviders();
  }

  async disconnectProvider(providerId: string): Promise<AIProvider[]> {
    await this.manager.disconnectProvider(providerId);
    return this.getProviders();
  }

  async checkProviderHealth(providerId: string): Promise<ProviderHealth> {
    const adapter = this.manager.getProvider(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" was not found.`);
    }

    return adapter.checkHealth();
  }

  async generateResponse(
    providerId: string,
    request: AIRequest,
    projectId?: string,
  ): Promise<AIResponse> {
    const result = await this.executionService.execute({
      taskType: "general",
      projectId,
      messages: request.messages,
      preferredProviderId: providerId,
      preferredModelId: request.modelId,
      temperature: request.temperature,
      maxTokens: request.maxTokens,
    });

    return result.response;
  }
}

export const aiProviderService = new AIProviderService();
