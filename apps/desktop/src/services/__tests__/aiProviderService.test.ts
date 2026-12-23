import { beforeEach, describe, expect, it, vi } from "vitest";
import { AIProviderManager } from "@nm-nexus/core";

vi.mock("../memoryService", () => ({
  memoryManager: {
    getApprovedMemories: vi.fn(async () => [
      {
        id: "memory-1",
        content: "User prefers dark purple themes.",
        category: "preference",
        source: "manual",
        status: "approved",
        tags: [],
        createdAt: "2026-12-23T00:00:00.000Z",
        updatedAt: "2026-12-23T00:00:00.000Z",
      },
    ]),
  },
}));

import { aiProviderService } from "../aiProviderService";

describe("AIProviderService memory integration", () => {
  beforeEach(async () => {
    await aiProviderService.connectMockProvider();
  });

  it("passes approved memories into the AI request", async () => {
    const generateSpy = vi.spyOn(
      AIProviderManager.prototype,
      "generateResponse",
    );

    await aiProviderService.generateResponse("mock-provider", {
      modelId: "mock-model",
      messages: [
        {
          role: "user",
          content: "Hello NM Nexus!",
        },
      ],
    });

    expect(generateSpy).toHaveBeenCalledOnce();

    const sentRequest = generateSpy.mock.calls[0]![1];

    expect(sentRequest.messages[0].role).toBe("system");
    expect(sentRequest.messages[0].content).toContain(
      "User prefers dark purple themes.",
    );

    expect(sentRequest.messages.at(-1)?.content).toBe("Hello NM Nexus!");

    generateSpy.mockRestore();
  });
});
