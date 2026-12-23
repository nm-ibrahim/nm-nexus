import { invoke } from "@tauri-apps/api/core";

import type {
  MemoryEntry,
  MemoryFilter,
  MemoryStore,
} from "@nm-nexus/core";

export class TauriMemoryStore implements MemoryStore {
  async save(memory: MemoryEntry): Promise<void> {
    await invoke("save_memory", { memory });
  }

  async getById(id: string): Promise<MemoryEntry | undefined> {
    const memory = await invoke<MemoryEntry | null>(
      "get_memory",
      { id },
    );

    return memory ?? undefined;
  }

  async getAll(filter?: MemoryFilter): Promise<MemoryEntry[]> {
    const memories = await invoke<MemoryEntry[]>(
      "get_all_memories",
    );

    if (!filter) return memories;

    return memories.filter((memory) => {
      if (filter.category && memory.category !== filter.category) {
        return false;
      }

      if (filter.source && memory.source !== filter.source) {
        return false;
      }

      if (filter.status && memory.status !== filter.status) {
        return false;
      }

      if (filter.projectId && memory.projectId !== filter.projectId) {
        return false;
      }

      if (
        filter.tags?.length &&
        !filter.tags.every((tag) => memory.tags.includes(tag))
      ) {
        return false;
      }

      return true;
    });
  }

  async delete(id: string): Promise<boolean> {
    return invoke<boolean>("delete_memory", { id });
  }

  async clear(): Promise<void> {
    const memories = await this.getAll();

    await Promise.all(
      memories.map((memory) => this.delete(memory.id)),
    );
  }

  async count(): Promise<number> {
    const memories = await this.getAll();
    return memories.length;
  }
}