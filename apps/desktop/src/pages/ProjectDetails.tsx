import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import type { ProjectEntry, ProjectStatus, MemoryEntry } from "@nm-nexus/core";

import { projectManager } from "../services/projectService";
import { memoryManager } from "../services/memoryService";

function ProjectDetails() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const [project, setProject] = useState<ProjectEntry | null>(null);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [memoriesLoading, setMemoriesLoading] = useState(true);
  const [memoriesError, setMemoriesError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rootDirectory, setRootDirectory] = useState("");
  const [technologies, setTechnologies] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");

  useEffect(() => {
    async function loadProject() {
      if (!projectId) {
        setError("Project ID is missing.");
        setLoading(false);
        return;
      }

      try {
        const result = await projectManager.getById(projectId);

        if (!result) {
          setError("Project not found.");
          return;
        }

        setProject(result);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load project.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadProject();
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;

    async function loadProjectMemories() {
      if (!projectId) {
        setMemoriesLoading(false);
        return;
      }

      try {
        setMemoriesLoading(true);
        setMemoriesError(null);

        const results = await memoryManager.getAll({
          projectId,
        });

        if (!cancelled) {
          setMemories(results);
        }
      } catch (err) {
        if (!cancelled) {
          setMemoriesError(
            err instanceof Error
              ? err.message
              : "Failed to load project memories.",
          );
        }
      } finally {
        if (!cancelled) {
          setMemoriesLoading(false);
        }
      }
    }

    void loadProjectMemories();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  function handleStartEditing() {
    if (!project) return;

    setName(project.name);
    setDescription(project.description);
    setRootDirectory(project.rootDirectory ?? "");
    setTechnologies(project.technologies.join(", "));
    setStatus(project.status);
    setEditing(true);
    setError(null);
  }

  async function handleSaveProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!projectId) return;

    setSaving(true);
    setError(null);

    try {
      const updated = await projectManager.update(projectId, {
        name,
        description,
        rootDirectory: rootDirectory.trim() || undefined,
        technologies: technologies
          .split(",")
          .map((technology) => technology.trim())
          .filter(Boolean),
        status,
      });

      if (!updated) {
        throw new Error("Project not found.");
      }

      setProject(updated);
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update project.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main className="projects-page">Loading project...</main>;
  }

  if (!project) {
    return (
      <main className="projects-page">
        <p className="projects-error">{error || "Project not found."}</p>

        <button onClick={() => navigate("/projects")}>Back to projects</button>
      </main>
    );
  }

  return (
    <main className="projects-page">
      <header className="projects-header">
        <div>
          <span className="projects-eyebrow">WORKSPACE / PROJECT DETAILS</span>

          <h1>{project.name}</h1>

          <p>{project.description || "No project description provided."}</p>
        </div>

        <button
          className="project-create-button"
          onClick={() => navigate("/projects")}
        >
          Back to projects
        </button>
      </header>

      <section className="project-form-section">
        <div className="project-form-heading">
          <h2>Project overview</h2>
          <p>Information about this workspace project.</p>
        </div>

        {error && (
          <p className="projects-error" role="alert">
            {error}
          </p>
        )}

        {editing ? (
          <form className="project-form" onSubmit={handleSaveProject}>
            <div className="project-form-group">
              <label htmlFor="edit-project-name">Project name *</label>
              <input
                id="edit-project-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>

            <div className="project-form-group">
              <label htmlFor="edit-project-directory">Root directory</label>
              <input
                id="edit-project-directory"
                value={rootDirectory}
                onChange={(event) => setRootDirectory(event.target.value)}
              />
            </div>

            <div className="project-form-group full-width">
              <label htmlFor="edit-project-description">Description</label>
              <textarea
                id="edit-project-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="project-form-group full-width">
              <label htmlFor="edit-project-technologies">Technologies</label>
              <input
                id="edit-project-technologies"
                value={technologies}
                onChange={(event) => setTechnologies(event.target.value)}
                placeholder="Rust, React, TypeScript"
              />
            </div>

            <div className="project-form-group">
              <label htmlFor="edit-project-status">Status</label>
              <select
                id="edit-project-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ProjectStatus)
                }
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div className="project-form-actions">
              <button
                className="project-create-button"
                type="submit"
                disabled={saving || !name.trim()}
              >
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="project-details-content">
              <p>
                <strong>Status:</strong> {project.status}
              </p>

              <p>
                <strong>Root directory:</strong>{" "}
                {project.rootDirectory || "Not specified"}
              </p>

              <p>
                <strong>Technologies:</strong>{" "}
                {project.technologies.length > 0
                  ? project.technologies.join(", ")
                  : "None specified"}
              </p>

              <p>
                <strong>Created:</strong>{" "}
                {new Date(project.createdAt).toLocaleString()}
              </p>

              <p>
                <strong>Last updated:</strong>{" "}
                {new Date(project.updatedAt).toLocaleString()}
              </p>
            </div>

            <div className="project-form-actions">
              <button
                className="project-create-button"
                type="button"
                onClick={handleStartEditing}
              >
                Edit project
              </button>
            </div>
          </>
        )}
      </section>

      <section className="project-form-section">
        <div className="project-form-heading">
          <h2>Project Memories</h2>
          <p>Memories associated with {project.name}.</p>
        </div>

        {memoriesLoading ? (
          <p>Loading project memories...</p>
        ) : memoriesError ? (
          <p className="projects-error">{memoriesError}</p>
        ) : memories.length === 0 ? (
          <p>No memories are linked to this project yet.</p>
        ) : (
          <div className="project-details-content">
            {memories.map((memory) => (
              <article key={memory.id}>
                <h3>{memory.category}</h3>
                <p>{memory.content}</p>
                <small>
                  {memory.source} · {memory.status}
                </small>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
export default ProjectDetails;
