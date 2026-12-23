import { describe, it, expect } from "vitest";

import { MemoryContextBuilder } from "../src/memory/memory-context-builder.js";
import type { MemoryEntry } from "../src/memory/memory-types.js";

describe("MemoryContextBuilder", () => {
  const builder = new MemoryContextBuilder();

  const createMemory = (
    id: string,
    category: MemoryEntry["category"],
    content: string,
    status: MemoryEntry["status"] = "approved",
  ): MemoryEntry => ({
    id,
    category,
    content,
    status,
    source: "manual",
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  it("should return null when there are no approved memories", () => {
    const result = builder.build([
      createMemory("1", "user", "Pending memory", "pending"),
      createMemory("2", "project", "Disabled memory", "disabled"),
    ]);

    expect(result).toBeNull();
  });

  it("should build context from approved memories", () => {
    const result = builder.build([
      createMemory("1", "user", "My name is Ibrahim"),
      createMemory("2", "preference", "I prefer dark themes"),
    ]);

    expect(result).not.toBeNull();
    expect(result?.memoryCount).toBe(2);
    expect(result?.memoryIds).toEqual(["1", "2"]);
    expect(result?.content).toContain("My name is Ibrahim");
    expect(result?.content).toContain("I prefer dark themes");
  });

  it("should group memories by category", () => {
    const result = builder.build([
      createMemory("1", "preference", "I prefer dark themes"),
      createMemory("2", "user", "My name is Ibrahim"),
      createMemory("3", "preference", "I prefer simple interfaces"),
    ]);

    expect(result?.content).toContain("## PREFERENCE");
    expect(result?.content).toContain("## USER");

    expect(result?.content.indexOf("## PREFERENCE")).toBeLessThan(
      result?.content.indexOf("## USER") ?? 0,
    );
  });

  it("should exclude pending and disabled memories", () => {
    const result = builder.build([
      createMemory("1", "user", "Approved memory"),
      createMemory("2", "user", "Pending memory", "pending"),
      createMemory("3", "user", "Disabled memory", "disabled"),
    ]);

    expect(result?.memoryCount).toBe(1);
    expect(result?.content).toContain("Approved memory");
    expect(result?.content).not.toContain("Pending memory");
    expect(result?.content).not.toContain("Disabled memory");
  });

  it("should respect the configured character limit", () => {
    const limitedBuilder = new MemoryContextBuilder({
      maxCharacters: 450,
    });

    const result = limitedBuilder.build([
      createMemory("1", "user", "A".repeat(100)),
      createMemory("2", "user", "B".repeat(100)),
    ]);

    expect(result).not.toBeNull();
    expect(result!.characterCount).toBeLessThanOrEqual(450);
    expect(result!.content.length).toBe(result!.characterCount);
  });

  it("should report when memories are excluded by the limit", () => {
    const limitedBuilder = new MemoryContextBuilder({
      maxCharacters: 450,
    });

    const result = limitedBuilder.build([
      createMemory("1", "user", "A".repeat(100)),
      createMemory("2", "user", "B".repeat(100)),
    ]);

    expect(result).not.toBeNull();
    expect(result!.truncated).toBe(true);
    expect(result!.memoryCount).toBe(1);
    expect(result!.memoryIds).toEqual(["1"]);
  });

  it("should reject an invalid character limit", () => {
    expect(() => new MemoryContextBuilder({ maxCharacters: 0 })).toThrow(
      "maxCharacters must be a positive integer.",
    );
  });

  it("should preserve input priority when selecting memories", () => {
    const limitedBuilder = new MemoryContextBuilder({
      maxCharacters: 450,
    });

    const result = limitedBuilder.build([
      createMemory("high", "preference", "A".repeat(100)),
      createMemory("medium", "user", "B".repeat(100)),
      createMemory("low", "project", "C".repeat(100)),
    ]);

    expect(result).not.toBeNull();
    expect(result!.memoryIds[0]).toBe("high");
    expect(result!.content).toContain("ID: high");
  });
});
