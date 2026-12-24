import { MemoryStore } from "./memory-store.js";

import type {
  CreateMemoryInput,
  MemoryEntry,
  MemoryFilter,
  UpdateMemoryInput,
} from "./memory-types.js";

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "are",
  "was",
  "were",
  "what",
  "when",
  "where",
  "who",
  "why",
  "how",
  "does",
  "did",
  "can",
  "could",
  "would",
  "should",
  "have",
  "has",
  "had",
  "this",
  "that",
  "these",
  "those",
  "with",
  "from",
  "into",
  "about",
  "your",
  "you",
  "my",
  "me",
  "is",
  "am",
  "be",
  "to",
  "of",
  "in",
  "on",
  "at",
  "it",
  "as",
  "an",
  "a",
]);

type MemoryIntent = "preference" | "learning" | "project" | "user";

function detectMemoryIntent(query: string): MemoryIntent | undefined {
  const normalizedQuery = query.toLowerCase();

  const intentPatterns: Record<MemoryIntent, RegExp> = {
    preference: /\b(prefer|preference|like|favorite|favourite)\b/g,
    learning: /\b(learn|learning|study|studying|course|education)\b/g,
    project: /\b(project|building|developing|application|app|software)\b/g,
    user: /\b(name|background|about me|who am i)\b/g,
  };

  const scores = Object.entries(intentPatterns).map(([intent, pattern]) => ({
    intent: intent as MemoryIntent,
    score: [...normalizedQuery.matchAll(pattern)].length,
  }));

  scores.sort((a, b) => b.score - a.score);

  if (scores[0].score === 0) {
    return undefined;
  }

  if (scores[0].score === scores[1].score) {
    return undefined;
  }

  return scores[0].intent;
}

export class MemoryManager {
  private readonly maxRetrievedMemories = 10;
  constructor(private readonly store: MemoryStore) {}

  async create(input: CreateMemoryInput): Promise<MemoryEntry> {
    const now = new Date().toISOString();

    const memory: MemoryEntry = {
      id: globalThis.crypto.randomUUID(),
      content: input.content,
      category: input.category,
      source: input.source,
      status: "pending",
      tags: input.tags ?? [],
      createdAt: now,
      updatedAt: now,
      projectId: input.projectId,
      metadata: input.metadata,
    };

    await this.store.save(memory);

    return memory;
  }

  async getById(id: string): Promise<MemoryEntry | undefined> {
    return this.store.getById(id);
  }

  async getAll(filter?: MemoryFilter): Promise<MemoryEntry[]> {
    return this.store.getAll(filter);
  }

  async getApprovedMemories(): Promise<MemoryEntry[]> {
    return this.store.getAll({
      status: "approved",
    });
  }

  async searchRelevantMemories(
    query: string,
    projectId?: string,
  ): Promise<MemoryEntry[]> {
    const memories = await this.store.getAll({
      status: "approved",
      ...(projectId ? { projectId } : {}),
    });

    const intent = detectMemoryIntent(query);

    const keywords = query
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word));

    if (keywords.length === 0) {
      return [];
    }

    return memories
      .map((memory) => {
        const content = memory.content.toLowerCase();
        const tags = memory.tags.map((tag) => tag.toLowerCase());

        const score = keywords.reduce((total, keyword) => {
          let points = 0;

          const wordPattern = new RegExp(`\\b${keyword}\\b`, "i");

          if (wordPattern.test(content)) {
            points += 2;
          }

          if (
            tags.some((tag) => {
              const tagWords = tag.split(/\W+/);
              return tagWords.includes(keyword);
            })
          ) {
            points += 3;
          }

          return total + points;
        }, 0);

        const phrasePattern =
          keywords.length > 1
            ? new RegExp(`\\b${keywords.join("\\s+")}\\b`, "i")
            : null;

        const phraseBonus = phrasePattern?.test(content) ? 5 : 0;

        const categoryBonus = intent && memory.category === intent ? 4 : 0;

        const finalScore = score + phraseBonus + categoryBonus;

        return { memory, score: finalScore };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, this.maxRetrievedMemories)
      .map((item) => item.memory);
  }

  async update(
    id: string,
    input: UpdateMemoryInput,
  ): Promise<MemoryEntry | undefined> {
    const memory = await this.store.getById(id);

    if (!memory) {
      return undefined;
    }

    const updatedMemory: MemoryEntry = {
      ...memory,
      ...input,
      updatedAt: new Date().toISOString(),
    };

    await this.store.save(updatedMemory);

    return updatedMemory;
  }

  async approve(id: string): Promise<boolean> {
    const memory = await this.update(id, {
      status: "approved",
    });

    return memory !== undefined;
  }

  async disable(id: string): Promise<boolean> {
    const memory = await this.update(id, {
      status: "disabled",
    });

    return memory !== undefined;
  }

  async enable(id: string): Promise<boolean> {
    const memory = await this.update(id, {
      status: "approved",
    });

    return memory !== undefined;
  }

  async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  async count(): Promise<number> {
    return this.store.count();
  }
}
