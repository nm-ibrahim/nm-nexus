import type { AIProviderAdapter } from "./provider-interface.js";

import type {
  AIProvider,
  AIProviderConfig,
  AIRequest,
  AIResponse,
  DiscoveredAIModel,
  ProviderHealth,
} from "./types.js";

export class MockAIProvider implements AIProviderAdapter {
  readonly provider: AIProvider = {
    id: "mock-provider",
    name: "NM Nexus Mock AI",
    type: "custom",
    status: "disconnected",
    enabled: true,
    models: [
      {
        id: "mock-model",
        name: "NM Mock Model",
        providerId: "mock-provider",
        capabilities: ["text", "code", "reasoning", "creative", "research"],
        capabilitySource: "provider",
        isAvailable: true,
      },
    ],
  };

  private initialized = false;

  async initialize(config: AIProviderConfig): Promise<void> {
    if (config.providerId !== this.provider.id) {
      throw new Error("Invalid provider configuration.");
    }

    this.initialized = true;
  }

  async connect(): Promise<void> {
    if (!this.initialized) {
      throw new Error("Provider must be initialized before connecting.");
    }

    this.provider.status = "connected";
  }

  async disconnect(): Promise<void> {
    this.provider.status = "disconnected";
  }

  async checkHealth(): Promise<ProviderHealth> {
    return {
      providerId: this.provider.id,
      status: this.provider.status,
      latencyMs: 50,
      lastChecked: Date.now(),
    };
  }

  async discoverModels(): Promise<DiscoveredAIModel[]> {
    if (this.provider.status !== "connected") {
      throw new Error("Provider is not connected.");
    }

    return this.provider.models.map((model) => ({
      id: model.id,
      name: model.name,
      providerId: model.providerId,
    }));
  }

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    if (request.signal?.aborted) {
      throw new DOMException("Request cancelled.", "AbortError");
    }

    if (this.provider.status !== "connected") {
      throw new Error("Provider is not connected.");
    }

    const lastMessage = request.messages.at(-1);

    if (!lastMessage) {
      throw new Error("AI request contains no messages.");
    }

    const userMessages = request.messages.filter(
      (message) => message.role === "user",
    );

    const previousUserMessages = userMessages.slice(0, -1);

    let content = `NM Nexus Mock AI received your message: ${lastMessage.content}`;

    const nameMessage = previousUserMessages.find((message) =>
      message.content.toLowerCase().includes("my name is"),
    );

    if (
      lastMessage.content.toLowerCase().includes("what is my name") &&
      nameMessage
    ) {
      const nameMatch = nameMessage.content.match(/my name is\s+([^.!?]+)/i);

      if (nameMatch) {
        content = `Your name is ${nameMatch[1].trim()}.`;
      }
    } else if (
      lastMessage.content
        .toLowerCase()
        .includes("what do you remember about me")
    ) {
      const previousDetails = previousUserMessages
        .map((message) => message.content)
        .join(" ");

      content = previousDetails
        ? `Based on our conversation, you previously told me: ${previousDetails}`
        : "I don't have any previous details about you in this conversation.";
    }

    if (request.signal?.aborted) {
      throw new DOMException("Request cancelled.", "AbortError");
    }

    return {
      providerId: this.provider.id,
      modelId: request.modelId,
      content,
      usage: {
        inputTokens: 10,
        outputTokens: 15,
      },
    };
  }
}
