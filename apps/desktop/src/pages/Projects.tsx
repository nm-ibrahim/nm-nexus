import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ProjectEntry } from "@nm-nexus/core";

import { projectManager } from "../services/projectService";
import "./Projects.css";

function Projects() {
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rootDirectory, setRootDirectory] = useState("");
  const [technologies, setTechnologies] = useState("");

  useEffect(() => {
    async function loadProjects() {
      try {
        const result = await projectManager.getAll();
        setProjects(result);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load projects.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadProjects();
  }, []);

  async function handleCreateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError(null);

    try {
      const project = await projectManager.create({
        name,
        description,
        rootDirectory: rootDirectory || undefined,
        technologies: technologies
          .split(",")
          .map((technology) => technology.trim())
          .filter(Boolean),
      });

      setProjects((current) => [project, ...current]);

      setName("");
      setDescription("");
      setRootDirectory("");
      setTechnologies("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create project.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="projects-page">
      <header className="projects-header">
        <div>
          <span className="projects-eyebrow">WORKSPACE / MANAGEMENT</span>
          <h1>Projects</h1>
          <p>Manage your projects and development continuity.</p>
        </div>

        <div className="project-count">
          {projects.length} {projects.length === 1 ? "Project" : "Projects"}
        </div>
      </header>

      <section className="project-form-section">
        <div className="project-form-heading">
          <h2>Create a project</h2>
          <p>Add a project to your NM Nexus workspace.</p>
        </div>

        <form className="project-form" onSubmit={handleCreateProject}>
          <div className="project-form-group">
            <label htmlFor="project-name">Project name *</label>
            <input
              id="project-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. NM Nexus"
              required
            />
          </div>

          <div className="project-form-group">
            <label htmlFor="project-directory">Root directory</label>
            <input
              id="project-directory"
              value={rootDirectory}
              onChange={(event) => setRootDirectory(event.target.value)}
              placeholder="C:/projects/nm-nexus"
            />
          </div>

          <div className="project-form-group full-width">
            <label htmlFor="project-description">Description</label>
            <textarea
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe your project..."
            />
          </div>

          <div className="project-form-group full-width">
            <label htmlFor="project-technologies">Technologies</label>
            <input
              id="project-technologies"
              value={technologies}
              onChange={(event) => setTechnologies(event.target.value)}
              placeholder="Rust, React, TypeScript"
            />
          </div>

          <div className="project-form-actions">
            <button
              className="project-create-button"
              type="submit"
              disabled={saving || !name.trim()}
            >
              {saving ? "Creating..." : "+ Create project"}
            </button>
          </div>
        </form>
      </section>

      {error && (
        <p className="projects-error" role="alert">
          {error}
        </p>
      )}

      <section className="projects-list-section">
        <div className="projects-list-heading">
          <div>
            <h2>Your projects</h2>
            <p>Your registered workspace projects.</p>
          </div>
        </div>

        {loading && <p>Loading projects...</p>}

        {!loading && projects.length === 0 && (
          <div className="projects-empty-state">
            <h3>No projects yet</h3>
            <p>Your projects will appear here when you create them.</p>
          </div>
        )}

        {!loading && projects.length > 0 && (
          <section className="projects-grid">
            {projects.map((project) => (
              <article
                className="project-card"
                key={project.id}
                onClick={() => navigate(`/projects/${project.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    navigate(`/projects/${project.id}`);
                  }
                }}
              >
                <h2>{project.name}</h2>

                <p>{project.description || "No description provided."}</p>

                {project.rootDirectory && <p>{project.rootDirectory}</p>}

                <div className="project-technologies">
                  {project.technologies.map((technology) => (
                    <span key={technology}>{technology}</span>
                  ))}
                </div>

                <span className={`project-status ${project.status}`}>
                  {project.status}
                </span>
              </article>
            ))}
          </section>
        )}
      </section>
    </main>
  );
}

export default Projects;
