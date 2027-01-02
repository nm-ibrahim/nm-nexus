import { beforeEach, describe, expect, it, vi } from "vitest";
import { AIProviderManager } from "@nm-nexus/core";

const {
  mockSearchRelevantMemories,
  mockGetModelConfigurations,
  mockGetAutoConnect,
  mockGetPreferredProvider,
} = vi.hoisted(() => ({
  mockSearchRelevantMemories: vi.fn(async () => [
    {
      id: "memory-1",
      content: "User prefers dark purple themes.",
      category: "preference" as const,
      source: "manual" as const,
      status: "approved" as const,
      tags: [],
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
    },
  ]),

  mockGetModelConfigurations: vi.fn<
    () => Promise<
      {
        providerId: string;
        modelId: string;
        capabilities: string[];
        costPer1kTokens: number | null;
        overrideEnabled: boolean;
      }[]
    >
  >(async () => []),

  mockGetAutoConnect: vi.fn(async () => false),

  mockGetPreferredProvider: vi.fn(async () => undefined as string | undefined),
}));

vi.mock("../memoryService", () => ({
  memoryManager: {
    searchRelevantMemories: mockSearchRelevantMemories,
  },
}));

vi.mock("../modelConfigurationService", () => ({
  modelConfigurationService: {
    getAll: mockGetModelConfigurations,
    save: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../settingsService", () => ({
  settingsService: {
    getAutoConnectPreferredAIProvider: mockGetAutoConnect,
    getPreferredAIProvider: mockGetPreferredProvider,
  },
}));

import { aiProviderService } from "../aiProviderService";

describe("AIProviderService memory integration", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await aiProviderService.connectMockProvider();
  });

  it("retries preferred provider initialization after a failure", async () => {
    mockGetAutoConnect
      .mockRejectedValueOnce(new Error("Settings unavailable"))
      .mockResolvedValue(false);

    await expect(
      aiProviderService.initializePreferredProvider(),
    ).rejects.toThrow("Settings unavailable");

    await expect(
      aiProviderService.initializePreferredProvider(),
    ).resolves.toBeUndefined();

    expect(mockGetAutoConnect).toHaveBeenCalledTimes(2);
  });

  it("passes relevant approved memories into the AI request", async () => {
    const generateSpy = vi.spyOn(
      AIProviderManager.prototype,
      "generateResponse",
    );

    await aiProviderService.generateResponse("mock-provider", {
      messages: [
        {
          role: "user",
          content: "What dark purple themes do I prefer?",
        },
      ],
    });

    expect(mockSearchRelevantMemories).toHaveBeenCalledWith(
      "What dark purple themes do I prefer?",
      undefined,
    );

    expect(generateSpy).toHaveBeenCalledOnce();

    const sentRequest = generateSpy.mock.calls[0]![1];

    expect(sentRequest.messages[0].role).toBe("system");
    expect(sentRequest.messages[0].content).toContain(
      "User prefers dark purple themes.",
    );

    expect(sentRequest.messages.at(-1)?.content).toBe(
      "What dark purple themes do I prefer?",
    );

    generateSpy.mockRestore();
  });

  it("discovers available models through the provider service", async () => {
    const models =
      await aiProviderService.discoverProviderModels("mock-provider");

    expect(models).toEqual([
      {
        id: "mock-model",
        name: "NM Mock Model",
        providerId: "mock-provider",
        capabilities: ["text", "code", "reasoning", "creative", "research"],
        capabilitySource: "provider",
        isAvailable: true,
        costPer1kTokens: undefined,
      },
    ]);

    expect(aiProviderService.getDiscoveredModels("mock-provider")).toEqual(
      models,
    );
  });

  it("restores trusted capabilities after disabling a manual override", async () => {
    mockGetModelConfigurations.mockResolvedValue([
      {
        providerId: "mock-provider",
        modelId: "mock-model",
        capabilities: ["text"],
        costPer1kTokens: null,
        overrideEnabled: true,
      },
    ]);

    const overriddenModels =
      await aiProviderService.discoverProviderModels("mock-provider");

    expect(overriddenModels[0]?.capabilities).toEqual(["text"]);
    expect(overriddenModels[0]?.capabilitySource).toBe("manual");

    mockGetModelConfigurations.mockResolvedValue([
      {
        providerId: "mock-provider",
        modelId: "mock-model",
        capabilities: ["text"],
        costPer1kTokens: null,
        overrideEnabled: false,
      },
    ]);

    const restoredModels =
      await aiProviderService.discoverProviderModels("mock-provider");

    expect(restoredModels[0]?.capabilities).toEqual([
      "text",
      "code",
      "reasoning",
      "creative",
      "research",
    ]);
    expect(restoredModels[0]?.capabilitySource).toBe("provider");
  });

  it("rejects discovery for an unregistered provider", async () => {
    await expect(
      aiProviderService.discoverProviderModels("unknown-provider"),
    ).rejects.toThrow('Provider "unknown-provider" is not registered.');
  });
});
