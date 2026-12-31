import type { KnowledgeManager } from "./knowledge-manager.js";

export interface IndexFileInput {
  projectId: string;
  filePath: string;
  content: string;
}

export interface IndexFileResult {
  documentId: string;
  chunksCreated: number;
  skipped: boolean;
}

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;

export class KnowledgeIndexer {
  constructor(private readonly manager: KnowledgeManager) {}

  async getContentHash(content: string): Promise<string> {
    const hashBuffer = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(content),
    );

    return Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  async indexFile(input: IndexFileInput): Promise<IndexFileResult> {
    const { projectId, filePath, content } = input;

    if (!projectId.trim()) {
      throw new Error("Project ID cannot be empty");
    }

    if (!filePath.trim()) {
      throw new Error("File path cannot be empty");
    }

    const fileName = filePath.split(/[\\/]/).pop() ?? filePath;
    const fileType = fileName.includes(".")
      ? (fileName.split(".").pop()?.toLowerCase() ?? "unknown")
      : "unknown";

    const contentHash = await this.getContentHash(content);

    const existingDocuments =
      await this.manager.getDocumentsByProject(projectId);

    const existingDocument = existingDocuments.find(
      (document) => document.filePath === filePath,
    );

    if (existingDocument?.contentHash === contentHash) {
      return {
        documentId: existingDocument.id,
        chunksCreated: 0,
        skipped: true,
      };
    }

    if (existingDocument) {
      await this.manager.deleteDocument(existingDocument.id);
    }

    const document = await this.manager.saveDocument({
      projectId,
      filePath,
      fileName,
      fileType,
      contentHash,
    });

    const chunks = this.splitContent(content);

    if (chunks.length > 0) {
      await this.manager.saveChunks(
        chunks.map((chunk, index) => ({
          documentId: document.id,
          projectId,
          content: chunk,
          chunkIndex: index,
        })),
      );
    }

    return {
      documentId: document.id,
      chunksCreated: chunks.length,
      skipped: false,
    };
  }

  private splitContent(content: string): string[] {
    const normalized = content.trim();

    if (!normalized) {
      return [];
    }

    const chunks: string[] = [];

    let start = 0;

    while (start < normalized.length) {
      const end = Math.min(start + CHUNK_SIZE, normalized.length);

      chunks.push(normalized.slice(start, end));

      if (end === normalized.length) {
        break;
      }

      start = end - CHUNK_OVERLAP;
    }

    return chunks;
  }
}
