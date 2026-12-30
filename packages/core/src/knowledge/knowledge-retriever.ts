
import type { KnowledgeManager } from "./knowledge-manager.js";
import type { KnowledgeChunk } from "./knowledge-types.js";

export interface KnowledgeRetrievalOptions {
  limit?: number;
}

export interface KnowledgeRetrievalResult {
  chunks: KnowledgeChunk[];
  query: string;
  matchedCount: number;
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by",
  "for", "from", "how", "i", "in", "is", "it", "me",
  "of", "on", "or", "our", "the", "this", "to", "we",
  "what", "when", "where", "which", "who", "why",
  "with", "you", "your",
]);

export class KnowledgeRetriever {
  constructor(private readonly manager: KnowledgeManager) {}

  async retrieve(
    projectId: string | undefined,
    query: string,
    options: KnowledgeRetrievalOptions = {},
  ): Promise<KnowledgeRetrievalResult> {
    if (!projectId?.trim() || !query.trim()) {
      return {
        chunks: [],
        query,
        matchedCount: 0,
      };
    }

    const limit = Math.max(1, options.limit ?? 5);

    const terms = [
      ...new Set(
        query
          .toLowerCase()
          .match(/[a-z0-9_]+/g)
          ?.filter((term) => term.length > 1 && !STOP_WORDS.has(term)) ?? [],
      ),
    ];

    if (terms.length === 0) {
      return {
        chunks: [],
        query,
        matchedCount: 0,
      };
    }

    const projectChunks = await this.manager.getChunksByProject(projectId);

    const scoredChunks = projectChunks
      .map((chunk) => {
        const content = chunk.content.toLowerCase();

        const matchedTerms = terms.filter((term) =>
          content.includes(term),
        );

        return {
          chunk,
          score: matchedTerms.length,
        };
      })
      .filter((item) => item.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.chunk.chunkIndex - b.chunk.chunkIndex,
      );

    return {
      chunks: scoredChunks.slice(0, limit).map((item) => item.chunk),
      query,
      matchedCount: scoredChunks.length,
    };
  }
}
