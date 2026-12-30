export interface KnowledgeDocument {
  id: string;
  projectId: string;
  filePath: string;
  fileName: string;
  fileType: string;
  contentHash: string;
  indexedAt: string;
}

export interface KnowledgeChunk {
  id: string;
  documentId: string;
  projectId: string;
  content: string;
  chunkIndex: number;
}

export interface CreateKnowledgeDocumentInput {
  projectId: string;
  filePath: string;
  fileName: string;
  fileType: string;
  contentHash: string;
}

export interface CreateKnowledgeChunkInput {
  documentId: string;
  projectId: string;
  content: string;
  chunkIndex: number;
}