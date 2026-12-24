import type { ProjectStore } from "./project-store.js";
import type { ProjectEntry } from "./project-types.js";

export class InMemoryProjectStore implements ProjectStore {
  private readonly projects = new Map<string, ProjectEntry>();

  async save(project: ProjectEntry): Promise<void> {
    this.projects.set(project.id, structuredClone(project));
  }

  async getById(id: string): Promise<ProjectEntry | undefined> {
    const project = this.projects.get(id);

    return project ? structuredClone(project) : undefined;
  }

  async getAll(): Promise<ProjectEntry[]> {
    return Array.from(this.projects.values()).map((project) =>
      structuredClone(project),
    );
  }

  async delete(id: string): Promise<boolean> {
    return this.projects.delete(id);
  }
}