import { describe, it, expect, vi, beforeEach } from "vitest";
import { AIProviderHealthMonitor } from "../src/ai-providers/provider-health.js";
import { AIProviderRegistry } from "../src/ai-providers/provider-registry.js";
import type { AIProviderAdapter } from "../src/ai-providers/provider-interface.js";

function createMockAdapter(id: string): AIProviderAdapter {
  return {
    provider: {
      id,
      name: `Test Provider ${id}`,
      type: "cloud",
      status: "connected",
      models: [],
      enabled: true,
    },

    initialize: vi.fn(async () => {}),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),

    generateResponse: vi.fn(async () => ({
      providerId: id,
      modelId: "test-model",
      content: "Test response",
    })),

    checkHealth: vi.fn(async () => ({
      providerId: id,
      status: "connected" as const,
      latencyMs: 120,
      lastChecked: Date.now(),
    })),
  };
}

describe("AIProviderHealthMonitor", () => {
  let registry: AIProviderRegistry;
  let monitor: AIProviderHealthMonitor;
  let adapter: AIProviderAdapter;

  beforeEach(() => {
    registry = new AIProviderRegistry();
    monitor = new AIProviderHealthMonitor(registry);
    adapter = createMockAdapter("test-provider");

    registry.register(adapter);
  });

  it("checks the health of a registered provider", async () => {
    const result = await monitor.checkProviderHealth("test-provider");

    expect(adapter.checkHealth).toHaveBeenCalledTimes(1);
    expect(result.providerId).toBe("test-provider");
    expect(result.status).toBe("connected");
  });

  it("saves the health result after checking a provider", async () => {
    await monitor.checkProviderHealth("test-provider");

    const result = monitor.getProviderHealth("test-provider");

    expect(result).toBeDefined();
    expect(result?.providerId).toBe("test-provider");
    expect(result?.status).toBe("connected");
  });

  it("checks the health of all registered providers", async () => {
    const secondAdapter = createMockAdapter("second-provider");

    registry.register(secondAdapter);

    const results = await monitor.checkAllProvidersHealth();

    expect(results).toHaveLength(2);
    expect(adapter.checkHealth).toHaveBeenCalledTimes(1);
    expect(secondAdapter.checkHealth).toHaveBeenCalledTimes(1);
  });

  it("retrieves a saved provider health record", async () => {
    await monitor.checkProviderHealth("test-provider");

    const result = monitor.getProviderHealth("test-provider");

    expect(result).toBeDefined();
    expect(result?.providerId).toBe("test-provider");
  });

  it("retrieves all saved health records", async () => {
    const secondAdapter = createMockAdapter("second-provider");

    registry.register(secondAdapter);

    await monitor.checkAllProvidersHealth();

    const results = monitor.getAllHealthRecords();

    expect(results).toHaveLength(2);
  });

  it("clears a saved provider health record", async () => {
    await monitor.checkProviderHealth("test-provider");

    const result = monitor.clearProviderHealth("test-provider");

    expect(result).toBe(true);
    expect(monitor.getProviderHealth("test-provider")).toBeUndefined();
  });

  it("returns false when clearing a missing health record", () => {
    const result = monitor.clearProviderHealth("unknown-provider");

    expect(result).toBe(false);
  });

  it("throws an error when checking an unknown provider", async () => {
    await expect(
      monitor.checkProviderHealth("unknown-provider"),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });

  it("continues checking other providers when one health check fails", async () => {
    const secondAdapter = createMockAdapter("second-provider");

    vi.mocked(adapter.checkHealth).mockRejectedValue(
      new Error("Provider connection failed"),
    );

    registry.register(secondAdapter);

    const results = await monitor.checkAllProvidersHealth();

    expect(results).toHaveLength(2);

    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          providerId: "test-provider",
          status: "unavailable",
          lastError: "Provider connection failed",
        }),
        expect.objectContaining({
          providerId: "second-provider",
          status: "connected",
        }),
      ]),
    );

    expect(secondAdapter.checkHealth).toHaveBeenCalledTimes(1);
  });
});
