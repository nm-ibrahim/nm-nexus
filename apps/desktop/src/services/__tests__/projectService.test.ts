
import { describe, expect, it } from "vitest";

import { ProjectManager } from "@nm-nexus/core";

import { InMemoryProjectStore } from "@nm-nexus/core";

describe("Project service", () => {
  it("should create and retrieve a project", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    const project = await manager.create({
      name: "NM Nexus",
      description: "Personal AI desktop assistant",
      technologies: ["Rust", "React", "TypeScript"],
    });

    const retrieved = await manager.getById(project.id);

    expect(retrieved).toEqual(project);
  });

  it("should update a project", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    const project = await manager.create({
      name: "NM Nexus",
    });

    const updated = await manager.update(project.id, {
      status: "paused",
    });

    expect(updated?.status).toBe("paused");
  });

  it("should delete a project", async () => {
    const manager = new ProjectManager(new InMemoryProjectStore());

    const project = await manager.create({
      name: "NM Nexus",
    });

    expect(await manager.delete(project.id)).toBe(true);
    expect(await manager.getById(project.id)).toBeUndefined();
  });
});
