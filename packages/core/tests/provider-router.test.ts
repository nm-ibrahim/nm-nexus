import { describe, it, expect, beforeEach } from "vitest";
import { AIProviderRouter } from "../src/ai-providers/provider-router.js";
import { AIProviderRegistry } from "../src/ai-providers/provider-registry.js";
import type { AIProviderAdapter } from "../src/ai-providers/provider-interface.js";
import type { ProviderHealth } from "../src/ai-providers/types.js";

function createMockAdapter(
  id: string,
  status: "connected" | "disconnected" = "connected",
): AIProviderAdapter {
  return {
    provider: {
      id,
      name: `Test Provider ${id}`,
      type: "cloud",
      status,
      enabled: true,
      models: [
        {
          id: `${id}-model`,
          name: `Test Model ${id}`,
          providerId: id,
          capabilities: ["text", "reasoning"],
          capabilitySource: "catalogue",
          isAvailable: true,
          costPer1kTokens: 0.01,
        },
      ],
    },

    initialize: async () => {},
    connect: async () => {},
    disconnect: async () => {},

    generateResponse: async () => ({
      providerId: id,
      modelId: `${id}-model`,
      content: "Test response",
    }),

    checkHealth: async () => ({
      providerId: id,
      status: "connected",
    }),
  };
}

function createCodingAdapter(): AIProviderAdapter {
  const adapter = createMockAdapter("coding-provider");

  return {
    ...adapter,
    provider: {
      ...adapter.provider,
      models: [
        {
          id: "coding-model",
          name: "Coding Model",
          providerId: "coding-provider",
          capabilities: ["text", "reasoning", "code"],
          capabilitySource: "catalogue",
          isAvailable: true,
          costPer1kTokens: 0.02,
        },
      ],
    },
  };
}

function createHealthyRecords(providerIds: string[]): ProviderHealth[] {
  return providerIds.map((providerId) => ({
    providerId,
    status: "connected",
    latencyMs: 120,
    lastChecked: Date.now(),
  }));
}

describe("AIProviderRouter", () => {
  let registry: AIProviderRegistry;
  let router: AIProviderRouter;

  beforeEach(() => {
    registry = new AIProviderRegistry();
    router = new AIProviderRouter(registry);

    registry.register(createMockAdapter("provider-one"));
    registry.register(createMockAdapter("provider-two"));
    registry.register(createMockAdapter("provider-three", "disconnected"));
  });

  it("returns only enabled and connected providers", () => {
    const providers = router.getAvailableProviders();

    expect(providers).toHaveLength(2);
    expect(providers.map((adapter) => adapter.provider.id)).toEqual([
      "provider-one",
      "provider-two",
    ]);
  });

  it("returns available models from connected providers", () => {
    const models = router.getAvailableModels();

    expect(models).toHaveLength(2);
    expect(models.map((model) => model.id)).toEqual([
      "provider-one-model",
      "provider-two-model",
    ]);
  });

  it("finds models that support required capabilities", () => {
    const models = router.getModelsByCapabilities(["reasoning"]);

    expect(models).toHaveLength(2);
    expect(
      models.every((model) => model.capabilities.includes("reasoning")),
    ).toBe(true);
  });

  it("returns a model by its ID", () => {
    const model = router.getModelById("provider-one-model");

    expect(model?.id).toBe("provider-one-model");
  });

  it("returns the provider for a model", () => {
    const adapter = router.getProviderForModel("provider-one-model");

    expect(adapter?.provider.id).toBe("provider-one");
  });

  it("returns undefined for an unavailable model", () => {
    const adapter = router.getProviderForModel("unknown-model");

    expect(adapter).toBeUndefined();
  });

  it("routes manually to a selected model", () => {
    const result = router.routeToModel("provider-one-model");

    expect(result.selectedModelId).toBe("provider-one-model");
    expect(result.adapter.provider.id).toBe("provider-one");
    expect(result.reason).toBe("Model selected manually by the user.");
  });

  it("throws an error when manually selecting an unavailable model", () => {
    expect(() => {
      router.routeToModel("unknown-model");
    }).toThrow('Model "unknown-model" is not available.');
  });

  it("automatically selects a suitable model", () => {
    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: [],
      providerHealth: createHealthyRecords(["provider-one", "provider-two"]),
    });

    expect(result.selectedModelId).toBe("provider-one-model");
    expect(result.adapter.provider.id).toBe("provider-one");
    expect(result.reason).toBe(
      "Highest-ranked model selected based on provider performance score: 100.",
    );
  });

  it("does not automatically select models with unknown capabilities", () => {
    const adapter = createMockAdapter("unknown-capability-provider");

    adapter.provider.models = [
      {
        id: "unknown-capability-model",
        name: "Unknown Capability Model",
        providerId: "unknown-capability-provider",
        capabilities: [],
        capabilitySource: "unknown",
        isAvailable: true,
      },
    ];

    registry.register(adapter);

    expect(() => {
      router.routeAutomatically({
        taskType: "general",
        requiredCapabilities: [],
        preferredProviderId: "unknown-capability-provider",
        providerHealth: createHealthyRecords(["unknown-capability-provider"]),
      });
    }).toThrow(
      'Preferred provider "unknown-capability-provider" has no available models matching the required capabilities.',
    );
  });

  it("allows direct selection of a model with unknown capabilities", () => {
    const adapter = createMockAdapter("unknown-capability-provider");

    adapter.provider.models = [
      {
        id: "unknown-capability-model",
        name: "Unknown Capability Model",
        providerId: "unknown-capability-provider",
        capabilities: [],
        capabilitySource: "unknown",
        isAvailable: true,
      },
    ];

    registry.register(adapter);

    const result = router.routeToModel("unknown-capability-model");

    expect(result.selectedModelId).toBe("unknown-capability-model");
  });

  it("throws an error when no model supports the required capabilities", () => {
    expect(() => {
      router.routeAutomatically({
        taskType: "general",
        requiredCapabilities: ["image-generation"],
      });
    }).toThrow("No available models match the required capabilities.");
  });

  it("respects the preferred provider during automatic routing", () => {
    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: ["text"],
      preferredProviderId: "provider-two",
      providerHealth: createHealthyRecords(["provider-one", "provider-two"]),
    });

    expect(result.selectedModelId).toBe("provider-two-model");
    expect(result.adapter.provider.id).toBe("provider-two");
  });

  it("selects a model within the maximum allowed cost", () => {
    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: ["text"],
      maxCost: 0.01,
      providerHealth: createHealthyRecords(["provider-one", "provider-two"]),
    });

    expect(result.selectedModelId).toBe("provider-one-model");
  });

  it("does not silently switch when the preferred provider is unavailable", () => {
    expect(() => {
      router.routeAutomatically({
        taskType: "general",
        requiredCapabilities: ["text"],
        preferredProviderId: "provider-three",
        providerHealth: createHealthyRecords(["provider-one", "provider-two"]),
      });
    }).toThrow(
      'Preferred provider "provider-three" has no available models matching the required capabilities.',
    );
  });

  it("requires coding capabilities for coding tasks", () => {
    expect(() => {
      router.routeAutomatically({
        taskType: "coding",
        requiredCapabilities: ["text"],
        providerHealth: createHealthyRecords(["provider-one", "provider-two"]),
      });
    }).toThrow("No available models match the required capabilities.");
  });

  it("selects a model with coding capabilities for coding tasks", () => {
    registry.register(createCodingAdapter());

    const result = router.routeAutomatically({
      taskType: "coding",
      requiredCapabilities: ["text"],
      providerHealth: createHealthyRecords([
        "provider-one",
        "provider-two",
        "coding-provider",
      ]),
    });

    expect(result.selectedModelId).toBe("coding-model");
    expect(result.adapter.provider.id).toBe("coding-provider");
  });

  it("selects the provider with better measured performance", () => {
    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: ["text"],
      providerHealth: [
        {
          providerId: "provider-one",
          status: "connected",
          latencyMs: 450,
          lastChecked: Date.now(),
        },
        {
          providerId: "provider-two",
          status: "connected",
          latencyMs: 120,
          lastChecked: Date.now(),
        },
      ],
    });

    expect(result.selectedModelId).toBe("provider-two-model");
    expect(result.adapter.provider.id).toBe("provider-two");
    expect(result.reason).toContain("performance score: 100");
  });

  it("rejects automatic routing when no health information exists", () => {
    expect(() => {
      router.routeAutomatically({
        taskType: "general",
        requiredCapabilities: ["text"],
      });
    }).toThrow(
      "No suitable models have fresh, connected provider health information.",
    );
  });

  it("does not prefer a provider reported as unavailable", () => {
    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: ["text"],
      providerHealth: [
        {
          providerId: "provider-one",
          status: "unavailable",
          latencyMs: 50,
          lastChecked: Date.now(),
        },
        {
          providerId: "provider-two",
          status: "connected",
          latencyMs: 450,
          lastChecked: Date.now(),
        },
      ],
    });

    expect(result.selectedModelId).toBe("provider-two-model");
    expect(result.adapter.provider.id).toBe("provider-two");
  });

  it("does not use outdated health information for automatic routing", () => {
    const router = new AIProviderRouter(registry);

    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: [],
      providerHealth: [
        {
          providerId: "provider-one",
          status: "connected",
          latencyMs: 100,
          lastChecked: Date.now() - 10 * 60 * 1000,
        },
        {
          providerId: "provider-two",
          status: "connected",
          latencyMs: 400,
          lastChecked: Date.now(),
        },
      ],
    });

    expect(result.adapter.provider.id).toBe("provider-two");
  });

  it("treats missing health timestamps as unknown", () => {
    const router = new AIProviderRouter(registry);

    const result = router.routeAutomatically({
      taskType: "general",
      requiredCapabilities: [],
      providerHealth: [
        {
          providerId: "provider-one",
          status: "connected",
          latencyMs: 100,
        },
        {
          providerId: "provider-two",
          status: "connected",
          latencyMs: 400,
          lastChecked: Date.now(),
        },
      ],
    });

    expect(result.adapter.provider.id).toBe("provider-two");
  });
});
