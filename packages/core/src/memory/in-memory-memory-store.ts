import type {
  MemoryEntry,
  MemoryFilter,
} from "./memory-types.js";

import type { MemoryStore } from "./memory-store.js";

export class InMemoryMemoryStore implements MemoryStore {
  private memories = new Map<string, MemoryEntry>();

  async save(memory: MemoryEntry): Promise<void> {
    this.memories.set(memory.id, memory);
  }

  async getById(id: string): Promise<MemoryEntry | undefined> {
    return this.memories.get(id);
  }

  async getAll(filter?: MemoryFilter): Promise<MemoryEntry[]> {
    let results = Array.from(this.memories.values());

    if (!filter) return results;

    if (filter.category) {
      results = results.filter(
        (memory) => memory.category === filter.category,
      );
    }

    if (filter.source) {
      results = results.filter(
        (memory) => memory.source === filter.source,
      );
    }

    if (filter.status) {
      results = results.filter(
        (memory) => memory.status === filter.status,
      );
    }

    if (filter.projectId) {
      results = results.filter(
        (memory) => memory.projectId === filter.projectId,
      );
    }

    if (filter.tags?.length) {
      results = results.filter((memory) =>
        filter.tags!.every((tag) => memory.tags.includes(tag)),
      );
    }

    return results;
  }

  async delete(id: string): Promise<boolean> {
    return this.memories.delete(id);
  }

  async clear(): Promise<void> {
    this.memories.clear();
  }

  async count(): Promise<number> {
    return this.memories.size;
  }
}