import { describe, expect, it } from "vitest";

import { InMemoryKnowledgeStore } from "../src/knowledge/in-memory-knowledge-store.js";

import type {
  KnowledgeDocument,
  KnowledgeChunk,
} from "../src/knowledge/knowledge-types.js";

describe("InMemoryKnowledgeStore", () => {
  const createDocument = (
    overrides: Partial<KnowledgeDocument> = {},
  ): KnowledgeDocument => ({
    id: "document-1",
    projectId: "project-1",
    filePath: "/project/src/index.ts",
    fileName: "index.ts",
    fileType: "typescript",
    contentHash: "hash-1",
    indexedAt: "2026-12-28T00:00:00.000Z",
    ...overrides,
  });

  const createChunk = (
    overrides: Partial<KnowledgeChunk> = {},
  ): KnowledgeChunk => ({
    id: "chunk-1",
    documentId: "document-1",
    projectId: "project-1",
    content: "This is a test knowledge chunk.",
    chunkIndex: 0,
    ...overrides,
  });

  it("saves and retrieves a document", async () => {
    const store = new InMemoryKnowledgeStore();
    const document = createDocument();

    await store.saveDocument(document);

    expect(await store.getDocumentById("document-1")).toEqual(document);
  });

  it("returns only documents belonging to the requested project", async () => {
    const store = new InMemoryKnowledgeStore();

    await store.saveDocument(createDocument());

    await store.saveDocument(
      createDocument({
        id: "document-2",
        projectId: "project-2",
      }),
    );

    const documents = await store.getDocumentsByProject("project-1");

    expect(documents).toHaveLength(1);
    expect(documents[0]?.id).toBe("document-1");
  });

  it("saves and retrieves chunks in their original order", async () => {
    const store = new InMemoryKnowledgeStore();

    const chunks = [
      createChunk({ id: "chunk-2", chunkIndex: 1 }),
      createChunk({ id: "chunk-1", chunkIndex: 0 }),
    ];

    await store.saveChunks(chunks);

    expect(await store.getChunksByDocument("document-1")).toEqual([
      chunks[1],
      chunks[0],
    ]);
  });

  it("deletes a document and its associated chunks", async () => {
    const store = new InMemoryKnowledgeStore();

    await store.saveDocument(createDocument());
    await store.saveChunks([createChunk()]);

    expect(await store.deleteDocument("document-1")).toBe(true);
    expect(await store.getDocumentById("document-1")).toBeUndefined();
    expect(await store.getChunksByDocument("document-1")).toEqual([]);
  });

  it("deletes all knowledge belonging to a project", async () => {
    const store = new InMemoryKnowledgeStore();

    await store.saveDocument(createDocument());

    await store.saveDocument(
      createDocument({
        id: "document-2",
        projectId: "project-2",
      }),
    );

    await store.saveChunks([
      createChunk(),
      createChunk({
        id: "chunk-2",
        documentId: "document-2",
        projectId: "project-2",
      }),
    ]);

    await store.deleteProjectKnowledge("project-1");

    expect(await store.getDocumentsByProject("project-1")).toEqual([]);
    expect(await store.getChunksByProject("project-1")).toEqual([]);
    expect(await store.getDocumentsByProject("project-2")).toHaveLength(1);
  });
});