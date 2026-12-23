import { MemoryManager } from "@nm-nexus/core";
import { TauriMemoryStore } from "./TauriMemoryStore";

const memoryStore = new TauriMemoryStore();

export const memoryManager = new MemoryManager(memoryStore);