import { describe, it, expect } from "vitest";
import { MockAIProvider } from "../src/ai-providers/mock-provider.js";
import { AIProviderRegistry } from "../src/ai-providers/provider-registry.js";
import { AIProviderManager } from "../src/ai-providers/provider-manager.js";

describe("MockAIProvider", () => {
  it("initializes with valid configuration", async () => {
    const provider = new MockAIProvider();

    await expect(
      provider.initialize({
        providerId: "mock-provider",
      }),
    ).resolves.toBeUndefined();
  });

  it("rejects an invalid provider configuration", async () => {
    const provider = new MockAIProvider();

    await expect(
      provider.initialize({
        providerId: "wrong-provider",
      }),
    ).rejects.toThrow("Invalid provider configuration.");
  });

  it("connects successfully after initialization", async () => {
    const provider = new MockAIProvider();

    await provider.initialize({
      providerId: "mock-provider",
    });

    await provider.connect();

    expect(provider.provider.status).toBe("connected");
  });

  it("rejects connection before initialization", async () => {
    const provider = new MockAIProvider();

    await expect(provider.connect()).rejects.toThrow(
      "Provider must be initialized before connecting.",
    );
  });

  it("disconnects successfully", async () => {
    const provider = new MockAIProvider();

    await provider.initialize({
      providerId: "mock-provider",
    });

    await provider.connect();
    await provider.disconnect();

    expect(provider.provider.status).toBe("disconnected");
  });

  it("returns health information", async () => {
    const provider = new MockAIProvider();

    const health = await provider.checkHealth();

    expect(health.providerId).toBe("mock-provider");
    expect(health.status).toBe("disconnected");
    expect(health.latencyMs).toBe(50);
    expect(health.lastChecked).toBeTypeOf("number");
  });

  it("rejects response generation when disconnected", async () => {
    const provider = new MockAIProvider();

    await expect(
      provider.generateResponse({
        modelId: "mock-model",
        messages: [
          {
            role: "user",
            content: "Hello NM Nexus",
          },
        ],
      }),
    ).rejects.toThrow("Provider is not connected.");
  });

  it("generates a response successfully", async () => {
    const provider = new MockAIProvider();

    await provider.initialize({
      providerId: "mock-provider",
    });

    await provider.connect();

    const response = await provider.generateResponse({
      modelId: "mock-model",
      messages: [
        {
          role: "user",
          content: "Hello NM Nexus",
        },
      ],
    });

    expect(response.providerId).toBe("mock-provider");
    expect(response.modelId).toBe("mock-model");
    expect(response.content).toBe(
      "NM Nexus Mock AI received your message: Hello NM Nexus",
    );
    expect(response.usage).toEqual({
      inputTokens: 10,
      outputTokens: 15,
    });
  });

  it("retrieves information from previous conversation messages", async () => {
    const provider = new MockAIProvider();

    await provider.initialize({
      providerId: "mock-provider",
    });

    await provider.connect();

    const response = await provider.generateResponse({
      modelId: "mock-model",
      messages: [
        {
          role: "user",
          content: "My name is Ibrahim.",
        },
        {
          role: "assistant",
          content: "Nice to meet you, Ibrahim!",
        },
        {
          role: "user",
          content: "What do you remember about me?",
        },
      ],
    });

    expect(response.content).toBe(
      "Based on our conversation, you previously told me: My name is Ibrahim.",
    );
  });

  it("rejects requests with empty messages", async () => {
    const provider = new MockAIProvider();

    await provider.initialize({
      providerId: "mock-provider",
    });

    await provider.connect();

    await expect(
      provider.generateResponse({
        modelId: "mock-model",
        messages: [],
      }),
    ).rejects.toThrow("AI request contains no messages.");
  });

  it("registers and retrieves the mock provider", () => {
    const registry = new AIProviderRegistry();
    const provider = new MockAIProvider();

    registry.register(provider);

    expect(registry.has("mock-provider")).toBe(true);
    expect(registry.get("mock-provider")).toBe(provider);
  });

  it("rejects duplicate provider registration", () => {
    const registry = new AIProviderRegistry();
    const provider = new MockAIProvider();

    registry.register(provider);

    expect(() => registry.register(provider)).toThrow(
      'Provider "mock-provider" is already registered.',
    );
  });

  it("unregisters a provider successfully", () => {
    const registry = new AIProviderRegistry();
    const provider = new MockAIProvider();

    registry.register(provider);

    const result = registry.unregister("mock-provider");

    expect(result).toBe(true);
    expect(registry.has("mock-provider")).toBe(false);
    expect(registry.get("mock-provider")).toBeUndefined();
  });

  it("initializes a registered provider through the manager", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    expect(provider.provider.status).toBe("disconnected");
  });

  it("connects a registered provider through the manager", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await manager.connectProvider("mock-provider");

    expect(provider.provider.status).toBe("connected");
  });

  it("disconnects a registered provider through the manager", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await manager.connectProvider("mock-provider");
    await manager.disconnectProvider("mock-provider");

    expect(provider.provider.status).toBe("disconnected");
  });

  it("retrieves a registered provider through the manager", () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    expect(manager.getProvider("mock-provider")).toBe(provider);
  });

  it("retrieves all registered providers through the manager", () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    expect(manager.getAllProviders()).toEqual([provider]);
  });

  it("checks whether a provider is registered through the manager", () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    expect(manager.isProviderRegistered("mock-provider")).toBe(true);
    expect(manager.isProviderRegistered("unknown-provider")).toBe(false);
  });

  it("rejects initialization of an unregistered provider", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);

    await expect(
      manager.initializeProvider("unknown-provider", {
        providerId: "unknown-provider",
      }),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });

  it("rejects connection of an unregistered provider", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);

    await expect(manager.connectProvider("unknown-provider")).rejects.toThrow(
      'Provider "unknown-provider" is not registered.',
    );
  });

  it("rejects disconnection of an unregistered provider", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);

    await expect(
      manager.disconnectProvider("unknown-provider"),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });

  it("generates an AI response through the provider manager", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await manager.connectProvider("mock-provider");

    const response = await manager.generateResponse("mock-provider", {
      modelId: "mock-model",
      messages: [
        {
          role: "user",
          content: "Hello NM Nexus",
        },
      ],
    });

    expect(response.content).toBe(
      "NM Nexus Mock AI received your message: Hello NM Nexus",
    );

    expect(response.providerId).toBe("mock-provider");
  });

  it("rejects AI requests to an unregistered provider", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);

    await expect(
      manager.generateResponse("unknown-provider", {
        modelId: "mock-model",
        messages: [
          {
            role: "user",
            content: "Hello NM Nexus",
          },
        ],
      }),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });

  it("rejects AI requests when the provider is disconnected", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const provider = new MockAIProvider();

    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await expect(
      manager.generateResponse("mock-provider", {
        modelId: "mock-model",
        messages: [
          {
            role: "user",
            content: "Hello NM Nexus",
          },
        ],
      }),
    ).rejects.toThrow("Provider is not connected.");
  });

  it("manages the registered provider collection", () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);

    const firstProvider = new MockAIProvider();

    registry.register(firstProvider);

    expect(manager.getAllProviders()).toHaveLength(1);
    expect(manager.isProviderRegistered("mock-provider")).toBe(true);
    expect(manager.getProvider("mock-provider")).toBe(firstProvider);
  });
});
