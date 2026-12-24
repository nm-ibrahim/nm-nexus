import { describe, it, vi, expect } from "vitest";

import { AIProviderHealthMonitor } from "../src/ai-providers/provider-health.js";
import { AIProviderRegistry } from "../src/ai-providers/provider-registry.js";
import { AIProviderManager } from "../src/ai-providers/provider-manager.js";
import { AIProviderRouter } from "../src/ai-providers/provider-router.js";
import { AIExecutionService } from "../src/ai-providers/ai-execution-service.js";
import { MockAIProvider } from "../src/ai-providers/mock-provider.js";
import { MemoryManager, InMemoryMemoryStore } from "../src/index.js";

describe("AIExecutionService", () => {
  it("routes a request and returns the AI response", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const router = new AIProviderRouter(registry);
    const healthMonitor = new AIProviderHealthMonitor(registry);

    const executionService = new AIExecutionService(
      router,
      manager,
      healthMonitor,
    );

    const provider = new MockAIProvider();
    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await manager.connectProvider("mock-provider");

    const result = await executionService.execute({
      taskType: "general",
      messages: [
        {
          role: "user",
          content: "Hello NM Nexus!",
        },
      ],
    });

    expect(result.response.content).toContain("Hello NM Nexus!");
    expect(result.selectedProviderId).toBe("mock-provider");
    expect(result.selectedModelId).toBe("mock-model");
    expect(result.routingReason).toBeTruthy();
  });

  it("rejects execution when no suitable provider is available", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const router = new AIProviderRouter(registry);
    const healthMonitor = new AIProviderHealthMonitor(registry);

    const executionService = new AIExecutionService(
      router,
      manager,
      healthMonitor,
    );

    await expect(
      executionService.execute({
        taskType: "general",
        messages: [
          {
            role: "user",
            content: "Hello!",
          },
        ],
      }),
    ).rejects.toThrow();
  });

  it("should include only relevant approved memories in the AI request", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const router = new AIProviderRouter(registry);
    const healthMonitor = new AIProviderHealthMonitor(registry);

    const memoryManager = new MemoryManager(new InMemoryMemoryStore());

    const approved = await memoryManager.create({
      content: "User prefers dark themes",
      category: "preference",
      source: "manual",
    });

    await memoryManager.approve(approved.id);

    await memoryManager.create({
      content: "Pending memory",
      category: "user",
      source: "manual",
    });

    const disabled = await memoryManager.create({
      content: "Disabled memory",
      category: "user",
      source: "manual",
    });

    await memoryManager.approve(disabled.id);
    await memoryManager.disable(disabled.id);

    const executionService = new AIExecutionService(
      router,
      manager,
      healthMonitor,
      memoryManager,
    );

    const provider = new MockAIProvider();
    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await manager.connectProvider("mock-provider");

    const generateSpy = vi.spyOn(manager, "generateResponse");

    await executionService.execute({
      taskType: "general",
      messages: [
        {
          role: "user",
          content: "What dark themes do I prefer?",
        },
      ],
    });

    const sentRequest = generateSpy.mock.calls[0][1];

    expect(sentRequest.messages[0].role).toBe("system");
    expect(sentRequest.messages[0].content).toContain(
      "User prefers dark themes",
    );
    expect(sentRequest.messages[0].content).not.toContain("Pending memory");
    expect(sentRequest.messages[0].content).not.toContain("Disabled memory");

    expect(sentRequest.messages.at(-1)?.content).toBe(
      "What dark themes do I prefer?",
    );

    generateSpy.mockRestore();
  });

  it("should include only memories belonging to the requested project", async () => {
    const registry = new AIProviderRegistry();
    const manager = new AIProviderManager(registry);
    const router = new AIProviderRouter(registry);
    const healthMonitor = new AIProviderHealthMonitor(registry);

    const memoryManager = new MemoryManager(new InMemoryMemoryStore());

    const projectMemory = await memoryManager.create({
      content: "NM Nexus uses TypeScript, React, Rust and SQLite",
      category: "project",
      source: "manual",
      projectId: "nm-nexus",
    });

    await memoryManager.approve(projectMemory.id);

    const otherProjectMemory = await memoryManager.create({
      content: "Other project uses Python and Django",
      category: "project",
      source: "manual",
      projectId: "other-project",
    });

    await memoryManager.approve(otherProjectMemory.id);

    const executionService = new AIExecutionService(
      router,
      manager,
      healthMonitor,
      memoryManager,
    );

    const provider = new MockAIProvider();
    registry.register(provider);

    await manager.initializeProvider("mock-provider", {
      providerId: "mock-provider",
    });

    await manager.connectProvider("mock-provider");

    const generateSpy = vi.spyOn(manager, "generateResponse");

    await executionService.execute({
      taskType: "coding",
      projectId: "nm-nexus",
      messages: [
        {
          role: "user",
          content: "What technologies does this project use?",
        },
      ],
    });

    const sentRequest = generateSpy.mock.calls[0][1];

    expect(sentRequest.messages[0].content).toContain(
      "NM Nexus uses TypeScript, React, Rust and SQLite",
    );

    expect(sentRequest.messages[0].content).not.toContain(
      "Other project uses Python and Django",
    );

    generateSpy.mockRestore();
  });
});
