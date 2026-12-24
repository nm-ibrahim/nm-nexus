import { describe, it, expect, beforeEach } from "vitest";

import { MemoryManager, InMemoryMemoryStore } from "../src/index.js";

describe("MemoryManager", () => {
  let manager: MemoryManager;

  beforeEach(() => {
    manager = new MemoryManager(new InMemoryMemoryStore());
  });

  it("should create a memory with pending status", async () => {
    const memory = await manager.create({
      content: "User prefers dark themes",
      category: "preference",
      source: "manual",
      tags: ["theme"],
    });

    expect(memory.content).toBe("User prefers dark themes");
    expect(memory.status).toBe("pending");
    expect(memory.tags).toContain("theme");
  });

  it("should retrieve a memory by ID", async () => {
    const created = await manager.create({
      content: "Test memory",
      category: "user",
      source: "manual",
    });

    const retrieved = await manager.getById(created.id);

    expect(retrieved).toEqual(created);
  });

  it("should approve a memory", async () => {
    const memory = await manager.create({
      content: "Approved memory",
      category: "user",
      source: "manual",
    });

    expect(await manager.approve(memory.id)).toBe(true);

    const updated = await manager.getById(memory.id);

    expect(updated?.status).toBe("approved");
  });

  it("should disable a memory", async () => {
    const memory = await manager.create({
      content: "Disabled memory",
      category: "user",
      source: "manual",
    });

    expect(await manager.disable(memory.id)).toBe(true);

    const updated = await manager.getById(memory.id);

    expect(updated?.status).toBe("disabled");
  });

  it("should enable a disabled memory", async () => {
    const memory = await manager.create({
      content: "Memory to enable",
      category: "user",
      source: "manual",
    });

    await manager.disable(memory.id);

    expect(await manager.enable(memory.id)).toBe(true);

    const updated = await manager.getById(memory.id);

    expect(updated?.status).toBe("approved");
  });

  it("should retrieve only approved memories", async () => {
    const approved = await manager.create({
      content: "Approved memory",
      category: "user",
      source: "manual",
    });

    await manager.approve(approved.id);

    await manager.create({
      content: "Pending memory",
      category: "user",
      source: "manual",
    });

    const results = await manager.getApprovedMemories();

    expect(results).toHaveLength(1);
    expect(results[0].content).toBe("Approved memory");
  });

  it("should exclude disabled memories from retrieval", async () => {
    const memory = await manager.create({
      content: "Disabled memory",
      category: "user",
      source: "manual",
    });

    await manager.approve(memory.id);
    await manager.disable(memory.id);

    const results = await manager.getApprovedMemories();

    expect(results).toHaveLength(0);
  });

  it("should retrieve a memory again after re-enabling it", async () => {
    const memory = await manager.create({
      content: "Re-enabled memory",
      category: "user",
      source: "manual",
    });

    await manager.approve(memory.id);
    await manager.disable(memory.id);

    expect(await manager.getApprovedMemories()).toHaveLength(0);

    await manager.enable(memory.id);

    const results = await manager.getApprovedMemories();

    expect(results).toHaveLength(1);
    expect(results[0].content).toBe("Re-enabled memory");
  });

  it("should return an empty array when no memories are approved", async () => {
    await manager.create({
      content: "Pending memory",
      category: "user",
      source: "manual",
    });

    const results = await manager.getApprovedMemories();

    expect(results).toEqual([]);
  });

  it("should delete a memory", async () => {
    const memory = await manager.create({
      content: "Temporary memory",
      category: "user",
      source: "manual",
    });

    expect(await manager.delete(memory.id)).toBe(true);
    expect(await manager.getById(memory.id)).toBeUndefined();
  });

  it("should filter memories by category", async () => {
    await manager.create({
      content: "User information",
      category: "user",
      source: "manual",
    });

    await manager.create({
      content: "Project information",
      category: "project",
      source: "project",
    });

    const results = await manager.getAll({
      category: "project",
    });

    expect(results).toHaveLength(1);
    expect(results[0].category).toBe("project");
  });

  it("should count stored memories", async () => {
    await manager.create({
      content: "Memory one",
      category: "user",
      source: "manual",
    });

    await manager.create({
      content: "Memory two",
      category: "user",
      source: "manual",
    });

    expect(await manager.count()).toBe(2);
  });

  it("should retrieve memories relevant to a query", async () => {
    const relevant = await manager.create({
      content: "User prefers dark themes in applications",
      category: "preference",
      source: "manual",
      tags: ["theme", "dark"],
    });

    const unrelated = await manager.create({
      content: "User enjoys playing football",
      category: "user",
      source: "manual",
      tags: ["sports"],
    });

    await manager.approve(relevant.id);
    await manager.approve(unrelated.id);

    const results = await manager.searchRelevantMemories("dark theme");

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe(relevant.id);
  });

  it("should never retrieve pending or disabled memories", async () => {
    const pending = await manager.create({
      content: "User prefers dark themes",
      category: "preference",
      source: "manual",
    });

    const disabled = await manager.create({
      content: "User prefers dark applications",
      category: "preference",
      source: "manual",
    });

    await manager.approve(disabled.id);
    await manager.disable(disabled.id);

    const results = await manager.searchRelevantMemories("dark themes");

    expect(results).toHaveLength(0);
    expect(results.some((memory) => memory.id === pending.id)).toBe(false);
  });

  it("should return no results for unrelated queries", async () => {
    const memory = await manager.create({
      content: "User prefers dark themes",
      category: "preference",
      source: "manual",
    });

    await manager.approve(memory.id);

    const results = await manager.searchRelevantMemories(
      "learning mathematics",
    );

    expect(results).toHaveLength(0);
  });

  it("should rank exact phrase matches higher than weaker matches", async () => {
    const phraseMatch = await manager.create({
      content: "I prefer dark themes in my applications",
      category: "preference",
      source: "manual",
    });

    const keywordMatch = await manager.create({
      content: "I prefer dark colors and themes",
      category: "preference",
      source: "manual",
    });

    await manager.approve(phraseMatch.id);
    await manager.approve(keywordMatch.id);

    const results = await manager.searchRelevantMemories("dark themes");

    expect(results[0].id).toBe(phraseMatch.id);
  });

  it("should ignore common stopwords when searching", async () => {
    const memory = await manager.create({
      content: "User prefers dark themes",
      category: "preference",
      source: "manual",
    });

    await manager.approve(memory.id);

    const results = await manager.searchRelevantMemories(
      "What are the dark themes I prefer?",
    );

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(memory.id);
  });

  it("should prioritize preference memories for preference queries", async () => {
    const preference = await manager.create({
      content: "I prefer dark themes",
      category: "preference",
      source: "manual",
    });

    const user = await manager.create({
      content: "I prefer dark themes",
      category: "user",
      source: "manual",
    });

    await manager.approve(preference.id);
    await manager.approve(user.id);

    const results = await manager.searchRelevantMemories("What do I prefer?");

    expect(results[0].id).toBe(preference.id);
  });

  it("should prioritize learning memories for learning queries", async () => {
    const learning = await manager.create({
      content: "I am studying software development",
      category: "learning",
      source: "manual",
    });

    const user = await manager.create({
      content: "I am studying software development",
      category: "user",
      source: "manual",
    });

    await manager.approve(learning.id);
    await manager.approve(user.id);

    const results = await manager.searchRelevantMemories("What am I studying?");

    expect(results[0].id).toBe(learning.id);
  });

  it("should prioritize project memories for project queries", async () => {
    const project = await manager.create({
      content: "I am building an application",
      category: "project",
      source: "manual",
    });

    const user = await manager.create({
      content: "I am building an application",
      category: "user",
      source: "manual",
    });

    await manager.approve(project.id);
    await manager.approve(user.id);

    const results = await manager.searchRelevantMemories(
      "What project am I building?",
    );

    expect(results[0].id).toBe(project.id);
  });

  it("should prioritize user memories for background queries", async () => {
    const user = await manager.create({
      content: "My background is software development",
      category: "user",
      source: "manual",
    });

    const learning = await manager.create({
      content: "My background is software development",
      category: "learning",
      source: "manual",
    });

    await manager.approve(user.id);
    await manager.approve(learning.id);

    const results = await manager.searchRelevantMemories(
      "Tell me about my background",
    );

    expect(results[0].id).toBe(user.id);
  });

  it("should avoid category bonuses when query intents are tied", async () => {
    const preference = await manager.create({
      content: "I prefer learning software development",
      category: "preference",
      source: "manual",
    });

    const learning = await manager.create({
      content: "I prefer learning software development",
      category: "learning",
      source: "manual",
    });

    await manager.approve(preference.id);
    await manager.approve(learning.id);

    const results = await manager.searchRelevantMemories("I prefer learning");

    expect(results).toHaveLength(2);
    expect(results.map((memory) => memory.id)).toEqual([
      preference.id,
      learning.id,
    ]);
  });

  it("should prioritize the strongest intent when multiple intents appear", async () => {
    const project = await manager.create({
      content: "My software application project",
      category: "project",
      source: "manual",
    });

    const learning = await manager.create({
      content: "My software application project",
      category: "learning",
      source: "manual",
    });

    await manager.approve(project.id);
    await manager.approve(learning.id);

    const results = await manager.searchRelevantMemories(
      "software project project application",
    );

    expect(results[0].id).toBe(project.id);
  });

  it("should return no more than 10 relevant memories", async () => {
    for (let i = 0; i < 12; i++) {
      const memory = await manager.create({
        content: `User prefers dark themes number ${i}`,
        category: "preference",
        source: "manual",
      });

      await manager.approve(memory.id);
    }

    const results = await manager.searchRelevantMemories("dark themes");

    expect(results).toHaveLength(10);
  });

  it("should retrieve only memories belonging to the requested project", async () => {
    const projectA = await manager.create({
      content: "NM Nexus uses TypeScript and React",
      category: "project",
      source: "project",
      projectId: "project-a",
    });

    const projectB = await manager.create({
      content: "NM Nexus uses Rust and SQLite",
      category: "project",
      source: "project",
      projectId: "project-b",
    });

    await manager.approve(projectA.id);
    await manager.approve(projectB.id);

    const results = await manager.searchRelevantMemories(
      "NM Nexus TypeScript React Rust SQLite",
      "project-a",
    );

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(projectA.id);
    expect(results[0].projectId).toBe("project-a");
  });

  it("should search all approved memories when no project ID is provided", async () => {
    const projectA = await manager.create({
      content: "NM Nexus uses TypeScript",
      category: "project",
      source: "project",
      projectId: "project-a",
    });

    const projectB = await manager.create({
      content: "NM Nexus uses Rust",
      category: "project",
      source: "project",
      projectId: "project-b",
    });

    await manager.approve(projectA.id);
    await manager.approve(projectB.id);

    const results = await manager.searchRelevantMemories("NM Nexus");

    expect(results).toHaveLength(2);
    expect(results.map((memory) => memory.id)).toContain(projectA.id);
    expect(results.map((memory) => memory.id)).toContain(projectB.id);
  });
});
