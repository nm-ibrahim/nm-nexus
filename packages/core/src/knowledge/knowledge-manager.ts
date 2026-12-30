import type { KnowledgeStore } from "./knowledge-store.js";

import type {
  KnowledgeDocument,
  KnowledgeChunk,
  CreateKnowledgeDocumentInput,
  CreateKnowledgeChunkInput,
} from "./knowledge-types.js";

export class KnowledgeManager {
  constructor(private readonly store: KnowledgeStore) {}

  async saveDocument(
    input: CreateKnowledgeDocumentInput,
  ): Promise<KnowledgeDocument> {
    const document: KnowledgeDocument = {
      id: crypto.randomUUID(),
      ...input,
      indexedAt: new Date().toISOString(),
    };

    await this.store.saveDocument(document);

    return document;
  }

  async getDocumentById(id: string): Promise<KnowledgeDocument | undefined> {
    return this.store.getDocumentById(id);
  }

  async getDocumentsByProject(projectId: string): Promise<KnowledgeDocument[]> {
    return this.store.getDocumentsByProject(projectId);
  }

  async deleteDocument(id: string): Promise<boolean> {
    return this.store.deleteDocument(id);
  }

  async saveChunks(
    inputs: CreateKnowledgeChunkInput[],
  ): Promise<KnowledgeChunk[]> {
    for (const input of inputs) {
      const document = await this.store.getDocumentById(input.documentId);

      if (!document) {
        throw new Error(`Knowledge document not found: ${input.documentId}`);
      }

      if (document.projectId !== input.projectId) {
        throw new Error(
          `Project mismatch for knowledge document: ${input.documentId}`,
        );
      }
    }

    const chunks: KnowledgeChunk[] = inputs.map((input) => ({
      id: crypto.randomUUID(),
      ...input,
    }));

    await this.store.saveChunks(chunks);

    return chunks;
  }

  async getChunksByDocument(documentId: string): Promise<KnowledgeChunk[]> {
    return this.store.getChunksByDocument(documentId);
  }

  async getChunksByProject(projectId: string): Promise<KnowledgeChunk[]> {
    return this.store.getChunksByProject(projectId);
  }

  async deleteProjectKnowledge(projectId: string): Promise<void> {
    return this.store.deleteProjectKnowledge(projectId);
  }
}
