import { describe, it, expect } from "vitest";

import { KnowledgeContextBuilder } from "../src/knowledge/knowledge-context-builder.js";
import type { KnowledgeChunk } from "../src/knowledge/knowledge-types.js";

describe("KnowledgeContextBuilder", () => {
  const chunks: KnowledgeChunk[] = [
    {
      id: "chunk-1",
      documentId: "doc-1",
      projectId: "nm-nexus",
      content: "NM Nexus uses React and TypeScript.",
      chunkIndex: 0,
    },
    {
      id: "chunk-2",
      documentId: "doc-1",
      projectId: "nm-nexus",
      content: "The backend uses Rust and SQLite.",
      chunkIndex: 1,
    },
  ];

  it("builds context from retrieved chunks", () => {
    const builder = new KnowledgeContextBuilder();

    const result = builder.build(chunks);

    expect(result).not.toBeNull();
    expect(result?.content).toContain("Relevant project knowledge:");
    expect(result?.content).toContain("React and TypeScript");
    expect(result?.content).toContain("Rust and SQLite");
    expect(result?.chunkCount).toBe(2);
    expect(result?.chunkIds).toEqual(["chunk-1", "chunk-2"]);
  });

  it("returns null when no chunks are provided", () => {
    const builder = new KnowledgeContextBuilder();

    expect(builder.build([])).toBeNull();
  });

  it("respects the maximum character limit", () => {
    const builder = new KnowledgeContextBuilder(230);

    const result = builder.build(chunks);

    expect(result).not.toBeNull();
    expect(result!.characterCount).toBeLessThanOrEqual(230);
    expect(result!.truncated).toBe(true);
    expect(result!.chunkCount).toBe(1);
  });

  it("returns null when even the first chunk cannot fit", () => {
    const builder = new KnowledgeContextBuilder(10);

    const result = builder.build(chunks);

    expect(result).toBeNull();
  });

  it("does not modify the original chunks", () => {
    const builder = new KnowledgeContextBuilder();
    const original = structuredClone(chunks);

    builder.build(chunks);

    expect(chunks).toEqual(original);
  });
});
