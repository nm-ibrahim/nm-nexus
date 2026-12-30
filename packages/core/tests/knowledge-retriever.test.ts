
import { describe, it, expect } from "vitest";

import { KnowledgeRetriever } from "../src/knowledge/knowledge-retriever.js";
import { KnowledgeManager } from "../src/knowledge/knowledge-manager.js";
import { InMemoryKnowledgeStore } from "../src/knowledge/in-memory-knowledge-store.js";
import { KnowledgeIndexer } from "../src/knowledge/knowledge-indexer.js";

describe("KnowledgeRetriever", () => {
  async function createRetriever() {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());
    const indexer = new KnowledgeIndexer(manager);
    const retriever = new KnowledgeRetriever(manager);

    await indexer.indexFile({
      projectId: "nm-nexus",
      filePath: "src/ai.ts",
      content:
        "NM Nexus uses TypeScript and React for its frontend. " +
        "The AI execution service manages providers and routes requests.",
    });

    await indexer.indexFile({
      projectId: "other-project",
      filePath: "src/backend.py",
      content:
        "This project uses Python and Django for backend development.",
    });

    return retriever;
  }

  it("retrieves relevant chunks from the requested project", async () => {
    const retriever = await createRetriever();

    const result = await retriever.retrieve(
      "nm-nexus",
      "How does the AI execution service work?",
    );

    expect(result.chunks.length).toBeGreaterThan(0);
    expect(result.chunks[0].content).toContain("AI execution service");
    expect(result.matchedCount).toBeGreaterThan(0);
  });

  it("does not retrieve knowledge from another project", async () => {
    const retriever = await createRetriever();

    const result = await retriever.retrieve(
      "nm-nexus",
      "Python Django backend",
    );

    expect(result.chunks).toHaveLength(0);
  });

  it("returns no results when projectId is missing", async () => {
    const retriever = await createRetriever();

    const result = await retriever.retrieve(
      undefined,
      "TypeScript React",
    );

    expect(result.chunks).toHaveLength(0);
    expect(result.matchedCount).toBe(0);
  });

  it("respects the retrieval limit", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());
    const indexer = new KnowledgeIndexer(manager);
    const retriever = new KnowledgeRetriever(manager);

    await indexer.indexFile({
      projectId: "nm-nexus",
      filePath: "src/large.ts",
      content: "TypeScript React development. ".repeat(150),
    });

    const result = await retriever.retrieve(
      "nm-nexus",
      "TypeScript React",
      { limit: 2 },
    );

    expect(result.chunks).toHaveLength(2);
  });

  it("returns no results for queries containing only stop words", async () => {
    const retriever = await createRetriever();

    const result = await retriever.retrieve(
      "nm-nexus",
      "how is it and what",
    );

    expect(result.chunks).toHaveLength(0);
    expect(result.matchedCount).toBe(0);
  });
});
