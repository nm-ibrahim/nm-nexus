import { describe, expect, it } from "vitest";

import { InMemoryProjectStore } from "../src/projects/in-memory-project-store.js";

import type { ProjectEntry } from "../src/projects/project-types.js";

function createProject(): ProjectEntry {
  return {
    id: "project-1",
    name: "NM Nexus",
    description: "Personal AI desktop assistant",
    rootDirectory: "C:/projects/nm-nexus",
    technologies: ["Rust", "React", "TypeScript"],
    status: "active",
    createdAt: "2026-12-23T10:00:00Z",
    updatedAt: "2026-12-23T10:00:00Z",
  };
}

describe("InMemoryProjectStore", () => {
  it("should save and retrieve a project", async () => {
    const store = new InMemoryProjectStore();
    const project = createProject();

    await store.save(project);

    expect(await store.getById(project.id)).toEqual(project);
  });

  it("should return undefined for a missing project", async () => {
    const store = new InMemoryProjectStore();

    expect(await store.getById("missing")).toBeUndefined();
  });

  it("should update an existing project", async () => {
    const store = new InMemoryProjectStore();
    const project = createProject();

    await store.save(project);

    project.name = "NM Nexus Updated";
    await store.save(project);

    expect(await store.getAll()).toHaveLength(1);
    expect((await store.getById(project.id))?.name).toBe(
      "NM Nexus Updated",
    );
  });

  it("should delete a project", async () => {
    const store = new InMemoryProjectStore();

    await store.save(createProject());

    expect(await store.delete("project-1")).toBe(true);
    expect(await store.getById("project-1")).toBeUndefined();
  });

  it("should return false when deleting a missing project", async () => {
    const store = new InMemoryProjectStore();

    expect(await store.delete("missing")).toBe(false);
  });
});