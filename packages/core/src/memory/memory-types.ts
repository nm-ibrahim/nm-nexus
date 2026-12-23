
export type MemoryCategory =
  | "user"
  | "preference"
  | "conversation"
  | "project"
  | "learning";

export type MemorySource =
  | "manual"
  | "conversation"
  | "project"
  | "system";

export type MemoryStatus =
  | "pending"
  | "approved"
  | "disabled";

export interface MemoryEntry {
  id: string;
  content: string;

  category: MemoryCategory;
  source: MemorySource;
  status: MemoryStatus;

  tags: string[];

  createdAt: string;
  updatedAt: string;

  projectId?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateMemoryInput {
  content: string;
  category: MemoryCategory;
  source: MemorySource;
  tags?: string[];
  projectId?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateMemoryInput {
  content?: string;
  category?: MemoryCategory;
  tags?: string[];
  status?: MemoryStatus;
  projectId?: string;
  metadata?: Record<string, unknown>;
}

export interface MemoryFilter {
  category?: MemoryCategory;
  source?: MemorySource;
  status?: MemoryStatus;
  projectId?: string;
  tags?: string[];
}
