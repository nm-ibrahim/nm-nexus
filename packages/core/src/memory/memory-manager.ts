import { MemoryStore } from "./memory-store.js";

import type {
  CreateMemoryInput,
  MemoryEntry,
  MemoryFilter,
  UpdateMemoryInput,
} from "./memory-types.js";

export class MemoryManager {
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
