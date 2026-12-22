import type { AIProviderAdapter } from "./provider-interface.js";

export class AIProviderRegistry {
  private providers = new Map<string, AIProviderAdapter>();

  register(adapter: AIProviderAdapter): void {
    const providerId = adapter.provider.id;

    if (this.providers.has(providerId)) {
      throw new Error(
        `Provider "${providerId}" is already registered.`,
      );
    }

    this.providers.set(providerId, adapter);
  }

  get(providerId: string): AIProviderAdapter | undefined {
    return this.providers.get(providerId);
  }

  getAll(): AIProviderAdapter[] {
    return Array.from(this.providers.values());
  }

  has(providerId: string): boolean {
    return this.providers.has(providerId);
  }

  unregister(providerId: string): boolean {
    return this.providers.delete(providerId);
  }
}