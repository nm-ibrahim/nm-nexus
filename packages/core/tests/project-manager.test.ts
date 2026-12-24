import { describe, expect, it } from "vitest";

import { ProjectManager } from "../src/projects/project-manager.js";
import { InMemoryProjectStore } from "../src/projects/in-memory-project-store.js";

describe("ProjectManager", () => {
  it("should create a project with default active status", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    const project = await manager.create({
      name: "NM Nexus",
      description: "Personal AI desktop assistant",
      technologies: ["Rust", "React"],
    });

    expect(project.id).toBeTruthy();
    expect(project.name).toBe("NM Nexus");
    expect(project.status).toBe("active");
  });

  it("should reject an empty project name", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    await expect(manager.create({ name: "   " })).rejects.toThrow(
      "Project name is required.",
    );
  });

  it("should retrieve all projects", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    await manager.create({ name: "NM Nexus" });
    await manager.create({ name: "Another Project" });

    expect(await manager.getAll()).toHaveLength(2);
  });

  it("should update an existing project", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    const project = await manager.create({ name: "NM Nexus" });

    const updated = await manager.update(project.id, {
      name: "NM Nexus Updated",
      status: "paused",
    });

    expect(updated?.name).toBe("NM Nexus Updated");
    expect(updated?.status).toBe("paused");
  });

  it("should return undefined when updating a missing project", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    expect(await manager.update("missing", { name: "Updated" })).toBeUndefined();
  });

  it("should delete a project", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    const project = await manager.create({ name: "NM Nexus" });

    expect(await manager.delete(project.id)).toBe(true);
    expect(await manager.getById(project.id)).toBeUndefined();
  });
});