import { describe, it, expect, vi, beforeEach } from "vitest";
import { AIProviderManager } from "../src/ai-providers/provider-manager.js";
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
    })),
  };
}

describe("AIProviderManager", () => {
  let registry: AIProviderRegistry;
  let manager: AIProviderManager;
  let adapter: AIProviderAdapter;

  beforeEach(() => {
    registry = new AIProviderRegistry();
    manager = new AIProviderManager(registry);
    adapter = createMockAdapter("test-provider");

    registry.register(adapter);
  });

  it("initializes a registered provider", async () => {
    const config = {
      providerId: "test-provider",
      settings: {
        temperature: 0.7,
      },
    };

    await manager.initializeProvider("test-provider", config);

    expect(adapter.initialize).toHaveBeenCalledWith(config);
  });

  it("connects a registered provider", async () => {
    await manager.connectProvider("test-provider");

    expect(adapter.connect).toHaveBeenCalledTimes(1);
  });

  it("disconnects a registered provider", async () => {
    await manager.disconnectProvider("test-provider");

    expect(adapter.disconnect).toHaveBeenCalledTimes(1);
  });

  it("retrieves a registered provider", () => {
    const result = manager.getProvider("test-provider");

    expect(result).toBe(adapter);
  });

  it("retrieves all registered providers", () => {
    const result = manager.getAllProviders();

    expect(result).toHaveLength(1);
    expect(result[0]).toBe(adapter);
  });

  it("checks whether a provider is registered", () => {
    expect(manager.isProviderRegistered("test-provider")).toBe(true);
    expect(manager.isProviderRegistered("unknown-provider")).toBe(false);
  });

  it("throws an error when initializing an unknown provider", async () => {
    await expect(
      manager.initializeProvider("unknown-provider", {
        providerId: "unknown-provider",
      }),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });

  it("throws an error when connecting an unknown provider", async () => {
    await expect(manager.connectProvider("unknown-provider")).rejects.toThrow(
      'Provider "unknown-provider" is not registered.',
    );
  });

  it("throws an error when disconnecting an unknown provider", async () => {
    await expect(
      manager.disconnectProvider("unknown-provider"),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });
});
