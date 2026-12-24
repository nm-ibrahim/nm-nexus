import type { ProjectEntry } from "./project-types.js";

export interface ProjectStore {
  save(project: ProjectEntry): Promise<void>;

  getById(id: string): Promise<ProjectEntry | undefined>;

  getAll(): Promise<ProjectEntry[]>;

  delete(id: string): Promise<boolean>;
}
