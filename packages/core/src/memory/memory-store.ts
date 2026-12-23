import type {
  MemoryEntry,
  MemoryFilter,
} from "./memory-types.js";

export interface MemoryStore {
  save(memory: MemoryEntry): Promise<void>;

  getById(id: string): Promise<MemoryEntry | undefined>;

  getAll(filter?: MemoryFilter): Promise<MemoryEntry[]>;

  delete(id: string): Promise<boolean>;

  clear(): Promise<void>;

  count(): Promise<number>;
}