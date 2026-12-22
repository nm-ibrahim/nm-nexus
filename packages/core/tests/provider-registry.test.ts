import { describe, it, expect } from "vitest";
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
    initialize: async () => {},
    connect: async () => {},
    disconnect: async () => {},
    generateResponse: async () => ({
      providerId: id,
      modelId: "test-model",
      content: "Test response",
    }),
    checkHealth: async () => ({
      providerId: id,
      status: "connected",
    }),
  };
}

describe("AIProviderRegistry", () => {
  it("registers and retrieves a provider", () => {
    const registry = new AIProviderRegistry();
    const adapter = createMockAdapter("test-provider");

    registry.register(adapter);

    expect(registry.get("test-provider")).toBe(adapter);
  });

  it("returns all registered providers", () => {
    const registry = new AIProviderRegistry();

    registry.register(createMockAdapter("provider-1"));
    registry.register(createMockAdapter("provider-2"));

    expect(registry.getAll()).toHaveLength(2);
  });

  it("checks whether a provider exists", () => {
    const registry = new AIProviderRegistry();

    registry.register(createMockAdapter("provider-1"));

    expect(registry.has("provider-1")).toBe(true);
    expect(registry.has("unknown")).toBe(false);
  });

  it("unregisters a provider", () => {
    const registry = new AIProviderRegistry();

    registry.register(createMockAdapter("provider-1"));

    expect(registry.unregister("provider-1")).toBe(true);
    expect(registry.has("provider-1")).toBe(false);
  });

  it("prevents duplicate provider registration", () => {
    const registry = new AIProviderRegistry();

    registry.register(createMockAdapter("provider-1"));

    expect(() => {
      registry.register(createMockAdapter("provider-1"));
    }).toThrow();
  });
});
