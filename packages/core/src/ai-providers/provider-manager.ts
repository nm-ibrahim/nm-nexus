import type { AIProviderConfig, AIRequest, AIResponse } from "./types.js";

import type { AIProviderAdapter } from "./provider-interface.js";

import { AIProviderRegistry } from "./provider-registry.js";

export class AIProviderManager {
  constructor(private readonly registry: AIProviderRegistry) {}

  async initializeProvider(
    providerId: string,
    config: AIProviderConfig,
  ): Promise<void> {
    const adapter = this.registry.get(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" is not registered.`);
    }

    await adapter.initialize(config);
  }

  async connectProvider(providerId: string): Promise<void> {
    const adapter = this.registry.get(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" is not registered.`);
    }

    await adapter.connect();
  }

  async disconnectProvider(providerId: string): Promise<void> {
    const adapter = this.registry.get(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" is not registered.`);
    }

    await adapter.disconnect();
  }

  async generateResponse(
    providerId: string,
    request: AIRequest,
  ): Promise<AIResponse> {
    const adapter = this.registry.get(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" is not registered.`);
    }

    return adapter.generateResponse(request);
  }

  getProvider(providerId: string): AIProviderAdapter | undefined {
    return this.registry.get(providerId);
  }

  getAllProviders(): AIProviderAdapter[] {
    return this.registry.getAll();
  }

  isProviderRegistered(providerId: string): boolean {
    return this.registry.has(providerId);
  }
}
