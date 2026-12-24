
import type { ProjectStore } from "./project-store.js";

import type {
  CreateProjectInput,
  ProjectEntry,
  UpdateProjectInput,
} from "./project-types.js";

export class ProjectManager {
  constructor(private readonly store: ProjectStore) {}

  async create(input: CreateProjectInput): Promise<ProjectEntry> {
    const now = new Date().toISOString();

    const project: ProjectEntry = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      description: input.description?.trim() ?? "",
      rootDirectory: input.rootDirectory,
      technologies: input.technologies ?? [],
      status: "active",
      createdAt: now,
      updatedAt: now,
    };

    if (!project.name) {
      throw new Error("Project name is required.");
    }

    await this.store.save(project);

    return project;
  }

  async getById(id: string): Promise<ProjectEntry | undefined> {
    return this.store.getById(id);
  }

  async getAll(): Promise<ProjectEntry[]> {
    return this.store.getAll();
  }

  async update(
    id: string,
    input: UpdateProjectInput,
  ): Promise<ProjectEntry | undefined> {
    const existing = await this.store.getById(id);

    if (!existing) {
      return undefined;
    }

    const updated: ProjectEntry = {
      ...existing,
      ...input,
      name: input.name?.trim() ?? existing.name,
      description: input.description?.trim() ?? existing.description,
      updatedAt: new Date().toISOString(),
    };

    if (!updated.name) {
      throw new Error("Project name is required.");
    }

    await this.store.save(updated);

    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}