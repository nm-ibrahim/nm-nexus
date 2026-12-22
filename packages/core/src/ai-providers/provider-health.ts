import type { ProviderHealth } from "./types.js";
import { AIProviderRegistry } from "./provider-registry.js";

export class AIProviderHealthMonitor {
  constructor(private readonly registry: AIProviderRegistry) {}
  private healthRecords = new Map<string, ProviderHealth>();

  async checkProviderHealth(providerId: string): Promise<ProviderHealth> {
    const adapter = this.registry.get(providerId);

    if (!adapter) {
      throw new Error(`Provider "${providerId}" is not registered.`);
    }

    try {
      const health = await adapter.checkHealth();

      this.healthRecords.set(providerId, health);

      return health;
    } catch (error) {
      const health: ProviderHealth = {
        providerId,
        status: "unavailable",
        lastChecked: Date.now(),
        lastError: error instanceof Error ? error.message : String(error),
      };

      this.healthRecords.set(providerId, health);

      return health;
    }
  }

  async checkAllProvidersHealth(): Promise<ProviderHealth[]> {
    const providers = this.registry.getAll();

    return Promise.all(
      providers.map((adapter) => this.checkProviderHealth(adapter.provider.id)),
    );
  }

  getProviderHealth(providerId: string): ProviderHealth | undefined {
    return this.healthRecords.get(providerId);
  }

  getAllHealthRecords(): ProviderHealth[] {
    return Array.from(this.healthRecords.values());
  }

  clearProviderHealth(providerId: string): boolean {
    return this.healthRecords.delete(providerId);
  }
}
