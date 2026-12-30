import type { KnowledgeStore } from "./knowledge-store.js";

import type {
  KnowledgeDocument,
  KnowledgeChunk,
} from "./knowledge-types.js";

export class InMemoryKnowledgeStore implements KnowledgeStore {
  private readonly documents = new Map<string, KnowledgeDocument>();
  private readonly chunks = new Map<string, KnowledgeChunk>();

  async saveDocument(document: KnowledgeDocument): Promise<void> {
    this.documents.set(document.id, { ...document });
  }

  async getDocumentById(
    id: string,
  ): Promise<KnowledgeDocument | undefined> {
    const document = this.documents.get(id);

    return document ? { ...document } : undefined;
  }

  async getDocumentsByProject(
    projectId: string,
  ): Promise<KnowledgeDocument[]> {
    return Array.from(this.documents.values())
      .filter((document) => document.projectId === projectId)
      .map((document) => ({ ...document }));
  }

  async deleteDocument(id: string): Promise<boolean> {
    const deleted = this.documents.delete(id);

    if (deleted) {
      for (const [chunkId, chunk] of this.chunks.entries()) {
        if (chunk.documentId === id) {
          this.chunks.delete(chunkId);
        }
      }
    }

    return deleted;
  }

  async saveChunks(chunks: KnowledgeChunk[]): Promise<void> {
    for (const chunk of chunks) {
      this.chunks.set(chunk.id, { ...chunk });
    }
  }

  async getChunksByDocument(
    documentId: string,
  ): Promise<KnowledgeChunk[]> {
    return Array.from(this.chunks.values())
      .filter((chunk) => chunk.documentId === documentId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex)
      .map((chunk) => ({ ...chunk }));
  }

  async getChunksByProject(
    projectId: string,
  ): Promise<KnowledgeChunk[]> {
    return Array.from(this.chunks.values())
      .filter((chunk) => chunk.projectId === projectId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex)
      .map((chunk) => ({ ...chunk }));
  }

  async deleteProjectKnowledge(projectId: string): Promise<void> {
    for (const [documentId, document] of this.documents.entries()) {
      if (document.projectId === projectId) {
        await this.deleteDocument(documentId);
      }
    }
  }
}