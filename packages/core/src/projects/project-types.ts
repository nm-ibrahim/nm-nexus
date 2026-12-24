export type ProjectStatus =
  | "active"
  | "paused"
  | "completed";

export interface ProjectEntry {
  id: string;
  name: string;
  description: string;
  rootDirectory?: string;
  technologies: string[];
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  rootDirectory?: string;
  technologies?: string[];
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  rootDirectory?: string;
  technologies?: string[];
  status?: ProjectStatus;
}