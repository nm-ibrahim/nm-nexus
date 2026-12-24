
import { invoke } from "@tauri-apps/api/core";

import type {
  ProjectEntry,
  ProjectStore,
} from "@nm-nexus/core";

export class TauriProjectStore implements ProjectStore {
  async save(project: ProjectEntry): Promise<void> {
    await invoke("save_project", { project });
  }

  async getById(id: string): Promise<ProjectEntry | undefined> {
    const project = await invoke<ProjectEntry | null>(
      "get_project",
      { id },
    );

    return project ?? undefined;
  }

  async getAll(): Promise<ProjectEntry[]> {
    return invoke<ProjectEntry[]>("get_all_projects");
  }

  async delete(id: string): Promise<boolean> {
    return invoke<boolean>("delete_project", { id });
  }
}
