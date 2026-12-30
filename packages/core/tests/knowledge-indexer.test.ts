import { beforeEach, describe, expect, it } from "vitest";

import { InMemoryKnowledgeStore } from "../src/knowledge/in-memory-knowledge-store.js";
import { KnowledgeManager } from "../src/knowledge/knowledge-manager.js";
import { KnowledgeIndexer } from "../src/knowledge/knowledge-indexer.js";

describe("KnowledgeIndexer", () => {
  let manager: KnowledgeManager;
  let indexer: KnowledgeIndexer;

  beforeEach(() => {
    const store = new InMemoryKnowledgeStore();

    manager = new KnowledgeManager(store);
    indexer = new KnowledgeIndexer(manager);
  });

  it("indexes a new project file", async () => {
    const result = await indexer.indexFile({
      projectId: "project-1",
      filePath: "src/index.ts",
      content: "console.log('Hello Nexus');",
    });

    expect(result.skipped).toBe(false);
    expect(result.chunksCreated).toBe(1);

    const documents = await manager.getDocumentsByProject("project-1");

    expect(documents).toHaveLength(1);
    expect(documents[0].fileName).toBe("index.ts");
    expect(documents[0].fileType).toBe("ts");
  });

  it("skips unchanged files", async () => {
    const input = {
      projectId: "project-1",
      filePath: "src/index.ts",
      content: "console.log('Hello Nexus');",
    };

    const first = await indexer.indexFile(input);
    const second = await indexer.indexFile(input);

    expect(first.skipped).toBe(false);
    expect(second.skipped).toBe(true);
    expect(second.documentId).toBe(first.documentId);
    expect(second.chunksCreated).toBe(0);

    const documents = await manager.getDocumentsByProject("project-1");

    expect(documents).toHaveLength(1);
  });

  it("replaces old knowledge when file content changes", async () => {
    const first = await indexer.indexFile({
      projectId: "project-1",
      filePath: "src/index.ts",
      content: "Old content",
    });

    const second = await indexer.indexFile({
      projectId: "project-1",
      filePath: "src/index.ts",
      content: "Updated content",
    });

    expect(second.skipped).toBe(false);
    expect(second.documentId).not.toBe(first.documentId);

    const documents = await manager.getDocumentsByProject("project-1");

    expect(documents).toHaveLength(1);

    const chunks = await manager.getChunksByDocument(second.documentId);

    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toBe("Updated content");
  });

  it("splits large files into overlapping chunks", async () => {
    const content = "a".repeat(2500);

    const result = await indexer.indexFile({
      projectId: "project-1",
      filePath: "large.txt",
      content,
    });

    expect(result.chunksCreated).toBe(3);

    const chunks = await manager.getChunksByDocument(result.documentId);

    expect(chunks[0].content).toHaveLength(1000);
    expect(chunks[1].content).toHaveLength(1000);
    expect(chunks[2].content).toHaveLength(800);

    expect(chunks[0].content.slice(-150)).toBe(chunks[1].content.slice(0, 150));
  });

  it("does not create chunks for empty files", async () => {
    const result = await indexer.indexFile({
      projectId: "project-1",
      filePath: "empty.txt",
      content: "   ",
    });

    expect(result.skipped).toBe(false);
    expect(result.chunksCreated).toBe(0);

    const chunks = await manager.getChunksByDocument(result.documentId);

    expect(chunks).toHaveLength(0);
  });

  it("keeps indexed files isolated between projects", async () => {
    await indexer.indexFile({
      projectId: "project-1",
      filePath: "src/index.ts",
      content: "Project one",
    });

    await indexer.indexFile({
      projectId: "project-2",
      filePath: "src/index.ts",
      content: "Project two",
    });

    const projectOne = await manager.getDocumentsByProject("project-1");
    const projectTwo = await manager.getDocumentsByProject("project-2");

    expect(projectOne).toHaveLength(1);
    expect(projectTwo).toHaveLength(1);

    expect(projectOne[0].id).not.toBe(projectTwo[0].id);
  });
});
