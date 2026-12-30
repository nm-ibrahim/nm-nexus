import { describe, expect, it } from "vitest";

import { KnowledgeManager } from "../src/knowledge/knowledge-manager.js";
import { InMemoryKnowledgeStore } from "../src/knowledge/in-memory-knowledge-store.js";

describe("KnowledgeManager", () => {
  it("creates and retrieves a knowledge document", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());

    const document = await manager.saveDocument({
      projectId: "project-1",
      filePath: "/project/src/index.ts",
      fileName: "index.ts",
      fileType: "typescript",
      contentHash: "hash-1",
    });

    expect(document.id).toBeTruthy();
    expect(document.projectId).toBe("project-1");
    expect(document.indexedAt).toBeTruthy();

    expect(await manager.getDocumentById(document.id)).toEqual(document);
  });

  it("creates and retrieves knowledge chunks", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());

    const document = await manager.saveDocument({
      projectId: "project-1",
      filePath: "/project/index.ts",
      fileName: "index.ts",
      fileType: "typescript",
      contentHash: "hash-1",
    });

    const chunks = await manager.saveChunks([
      {
        documentId: document.id,
        projectId: "project-1",
        content: "First section",
        chunkIndex: 0,
      },
      {
        documentId: document.id,
        projectId: "project-1",
        content: "Second section",
        chunkIndex: 1,
      },
    ]);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]?.id).toBeTruthy();
    expect(chunks[0]?.id).not.toBe(chunks[1]?.id);

    const stored = await manager.getChunksByDocument(document.id);

    expect(stored.map((chunk) => chunk.content)).toEqual([
      "First section",
      "Second section",
    ]);
  });

  it("rejects chunks that belong to a different project than their document", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());

    const document = await manager.saveDocument({
      projectId: "project-1",
      filePath: "/project-1/index.ts",
      fileName: "index.ts",
      fileType: "typescript",
      contentHash: "hash-1",
    });

    await expect(
      manager.saveChunks([
        {
          documentId: document.id,
          projectId: "project-2",
          content: "Incorrect project content",
          chunkIndex: 0,
        },
      ]),
    ).rejects.toThrow();
  });

  it("rejects chunks that reference a nonexistent document", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());

    await expect(
      manager.saveChunks([
        {
          documentId: "missing-document",
          projectId: "project-1",
          content: "Some content",
          chunkIndex: 0,
        },
      ]),
    ).rejects.toThrow("Knowledge document not found");
  });

  it("keeps knowledge separated between projects", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());

    await manager.saveDocument({
      projectId: "project-1",
      filePath: "/project-1/index.ts",
      fileName: "index.ts",
      fileType: "typescript",
      contentHash: "hash-1",
    });

    await manager.saveDocument({
      projectId: "project-2",
      filePath: "/project-2/index.ts",
      fileName: "index.ts",
      fileType: "typescript",
      contentHash: "hash-2",
    });

    const documents = await manager.getDocumentsByProject("project-1");

    expect(documents).toHaveLength(1);
    expect(documents[0]?.projectId).toBe("project-1");
  });

  it("deletes project knowledge", async () => {
    const manager = new KnowledgeManager(new InMemoryKnowledgeStore());

    await manager.saveDocument({
      projectId: "project-1",
      filePath: "/project/index.ts",
      fileName: "index.ts",
      fileType: "typescript",
      contentHash: "hash-1",
    });

    await manager.deleteProjectKnowledge("project-1");

    expect(await manager.getDocumentsByProject("project-1")).toEqual([]);
  });
});
