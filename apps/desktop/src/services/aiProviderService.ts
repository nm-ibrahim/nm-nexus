 import {
  AIProviderManager,
  AIProviderRegistry,
  MockAIProvider,
} from "@nm-nexus/core";

import type {
  AIProvider,
  AIRequest,
  AIResponse,
  ProviderHealth,
} from "@nm-nexus/core";

class AIProviderService {
  private registry = new AIProviderRegistry();
  private manager = new AIProviderManager(this.registry);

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

  async checkProviderHealth(
    providerId: string,
  ): Promise<ProviderHealth> {
    const adapter = this.manager.getProvider(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" was not found.`);
    }

    return adapter.checkHealth();
  }

  async generateResponse(
    providerId: string,
    request: AIRequest,
  ): Promise<AIResponse> {
    return this.manager.generateResponse(providerId, request);
  }
}

export const aiProviderService = new AIProviderService();