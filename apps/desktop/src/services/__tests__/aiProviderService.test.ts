import { beforeEach, describe, expect, it, vi } from "vitest";
import { AIProviderManager } from "@nm-nexus/core";

const { mockSearchRelevantMemories } = vi.hoisted(() => ({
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
}));

vi.mock("../memoryService", () => ({
  memoryManager: {
    searchRelevantMemories: mockSearchRelevantMemories,
  },
}));

vi.mock("../memoryService", () => ({
  memoryManager: {
    searchRelevantMemories: mockSearchRelevantMemories,
  },
}));

import { aiProviderService } from "../aiProviderService";

describe("AIProviderService memory integration", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await aiProviderService.connectMockProvider();
  });

  it("passes relevant approved memories into the AI request", async () => {
    const generateSpy = vi.spyOn(
      AIProviderManager.prototype,
      "generateResponse",
    );

    await aiProviderService.generateResponse("mock-provider", {
      modelId: "mock-model",
      messages: [
        {
          role: "user",
          content: "What dark purple themes do I prefer?",
        },
      ],
    });

    expect(mockSearchRelevantMemories).toHaveBeenCalledWith(
      "What dark purple themes do I prefer?",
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
});
