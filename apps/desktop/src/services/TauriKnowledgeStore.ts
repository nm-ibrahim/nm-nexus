import { invoke } from "@tauri-apps/api/core";

import type {
  KnowledgeChunk,
  KnowledgeDocument,
  KnowledgeStore,
} from "@nm-nexus/core";

export class TauriKnowledgeStore implements KnowledgeStore {
  async saveDocument(document: KnowledgeDocument): Promise<void> {
    await invoke("save_knowledge_document", { document });
  }

  async getDocumentById(id: string): Promise<KnowledgeDocument | undefined> {
    const document = await invoke<KnowledgeDocument | null>(
      "get_knowledge_document",
      { id },
    );

    return document ?? undefined;
  }

  async getDocumentsByProject(projectId: string): Promise<KnowledgeDocument[]> {
    return invoke<KnowledgeDocument[]>("get_knowledge_documents_by_project", {
      projectId,
    });
  }

  async deleteDocument(id: string): Promise<boolean> {
    return invoke<boolean>("delete_knowledge_document", { id });
  }

  async saveChunks(chunks: KnowledgeChunk[]): Promise<void> {
    await invoke("save_knowledge_chunks", { chunks });
  }

  async getChunksByDocument(documentId: string): Promise<KnowledgeChunk[]> {
    return invoke<KnowledgeChunk[]>("get_knowledge_chunks_by_document", {
      documentId,
    });
  }

  async getChunksByProject(projectId: string): Promise<KnowledgeChunk[]> {
    return invoke<KnowledgeChunk[]>("get_knowledge_chunks_by_project", {
      projectId,
    });
  }

  async deleteProjectKnowledge(projectId: string): Promise<void> {
    await invoke("delete_knowledge_by_project", { projectId });
  }
}
