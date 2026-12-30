import type {
  KnowledgeDocument,
  KnowledgeChunk,
} from "./knowledge-types.js";

export interface KnowledgeStore {
  saveDocument(document: KnowledgeDocument): Promise<void>;

  getDocumentById(id: string): Promise<KnowledgeDocument | undefined>;

  getDocumentsByProject(projectId: string): Promise<KnowledgeDocument[]>;

  deleteDocument(id: string): Promise<boolean>;

  saveChunks(chunks: KnowledgeChunk[]): Promise<void>;

  getChunksByDocument(documentId: string): Promise<KnowledgeChunk[]>;

  getChunksByProject(projectId: string): Promise<KnowledgeChunk[]>;

  deleteProjectKnowledge(projectId: string): Promise<void>;
}