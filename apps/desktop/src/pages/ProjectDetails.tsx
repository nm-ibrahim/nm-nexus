import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import type { ProjectEntry, ProjectStatus, MemoryEntry } from "@nm-nexus/core";

import { projectManager } from "../services/projectService";
import { memoryManager } from "../services/memoryService";
import {
  knowledgeIndexer,
  knowledgeManager,
} from "../services/knowledgeService";
import { TauriProjectScanner } from "../services/tauriProjectScanner";
import type { ScanResult } from "../services/tauriProjectScanner";

const projectScanner = new TauriProjectScanner();

type FileKnowledgeStatus =
  "indexed" | "outdated" | "not-indexed" | "unavailable";

function normalizeFilePath(path: string): string {
  return path.replace(/\\/g, "/").toLowerCase();
}

function ProjectDetails() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const [project, setProject] = useState<ProjectEntry | null>(null);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [memoriesLoading, setMemoriesLoading] = useState(true);
  const [memoriesError, setMemoriesError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [knowledgeDocuments, setKnowledgeDocuments] = useState<
    Awaited<ReturnType<typeof knowledgeManager.getDocumentsByProject>>
  >([]);
  const [fileStatuses, setFileStatuses] = useState<
    Record<string, FileKnowledgeStatus>
  >({});
  const [checkingFreshness, setCheckingFreshness] = useState(false);
  const [knowledgeLoading, setKnowledgeLoading] = useState(true);
  const [indexing, setIndexing] = useState(false);
  const [indexingProgress, setIndexingProgress] = useState({
    completed: 0,
    total: 0,
  });
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [indexingMessage, setIndexingMessage] = useState<string | null>(null);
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

  useEffect(() => {
    let cancelled = false;

    async function loadProjectKnowledge() {
      if (!projectId) {
        setKnowledgeLoading(false);
        return;
      }

      try {
        setKnowledgeLoading(true);
        setKnowledgeError(null);

        const documents =
          await knowledgeManager.getDocumentsByProject(projectId);

        if (!cancelled) {
          setKnowledgeDocuments(documents);
        }
      } catch (err) {
        if (!cancelled) {
          setKnowledgeError(
            err instanceof Error
              ? err.message
              : "Failed to load project Knowledge.",
          );
        }
      } finally {
        if (!cancelled) {
          setKnowledgeLoading(false);
        }
      }
    }

    void loadProjectKnowledge();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function checkKnowledgeFreshness(
    result: ScanResult,
    documents: Awaited<
      ReturnType<typeof knowledgeManager.getDocumentsByProject>
    >,
    projectRoot: string,
  ) {
    setCheckingFreshness(true);

    const statuses: Record<string, FileKnowledgeStatus> = {};

    try {
      for (const file of result.files) {
        const normalizedPath = normalizeFilePath(file.path);

        const document = documents.find(
          (item) => normalizeFilePath(item.filePath) === normalizedPath,
        );

        if (!document) {
          statuses[normalizedPath] = "not-indexed";
          continue;
        }

        try {
          const content = await projectScanner.readFile(projectRoot, file.path);

          const currentHash = await knowledgeIndexer.getContentHash(content);

          statuses[normalizedPath] =
            currentHash === document.contentHash ? "indexed" : "outdated";
        } catch (err) {
          console.error(`Could not check freshness for ${file.path}:`, err);

          statuses[normalizedPath] = "unavailable";
        }
      }

      setFileStatuses(statuses);
    } finally {
      setCheckingFreshness(false);
    }
  }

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

  async function handleScanProject() {
    if (scanLoading || indexing) return;

    if (!project?.rootDirectory) {
      setScanResult(null);
      setFileStatuses({});
      setScanError("This project does not have a root directory.");
      return;
    }

    setScanLoading(true);
    setScanError(null);
    setScanResult(null);
    setFileStatuses({});
    setIndexingMessage(null);

    try {
      const result = await projectScanner.scanProject(project.rootDirectory);

      setScanResult(result);

      const documents = await knowledgeManager.getDocumentsByProject(
        project.id,
      );

      setKnowledgeDocuments(documents);

      await checkKnowledgeFreshness(result, documents, project.rootDirectory);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Failed to scan project.",
      );
    } finally {
      setScanLoading(false);
    }
  }

  async function handleIndexProject() {
    if (scanLoading || indexing) return;

    if (!project || !scanResult || !project.rootDirectory?.trim()) {
      setKnowledgeError(
        "A project root directory and scan results are required before indexing.",
      );
      return;
    }

    // Store the validated directory for use inside the async loop.
    const rootDirectory = project.rootDirectory;

    setIndexing(true);
    setKnowledgeError(null);
    setIndexingMessage(null);

    const files = scanResult.files;

    setIndexingProgress({
      completed: 0,
      total: files.length,
    });

    let completed = 0;
    let failed = 0;

    for (const file of files) {
      try {
        const content = await projectScanner.readFile(rootDirectory, file.path);

        await knowledgeIndexer.indexFile({
          projectId: project.id,
          filePath: file.path,
          content,
        });
      } catch (err) {
        failed += 1;
        console.error(`Failed to index ${file.path}:`, err);
      } finally {
        completed += 1;
        setIndexingProgress({
          completed,
          total: files.length,
        });
      }
    }

    try {
      const documents = await knowledgeManager.getDocumentsByProject(
        project.id,
      );

      setKnowledgeDocuments(documents);

      await checkKnowledgeFreshness(scanResult, documents, rootDirectory);

      setIndexingMessage(
        `Indexing finished. ${completed - failed} successful, ${failed} failed.`,
      );
    } catch (err) {
      setKnowledgeError(
        err instanceof Error
          ? err.message
          : "Failed to refresh Knowledge documents.",
      );
    } finally {
      setIndexing(false);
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
      <header className="projects-header project-details-header">
        <div className="project-details-title">
          <span className="projects-eyebrow">WORKSPACE / PROJECT DETAILS</span>

          <div className="project-details-name-row">
            <h1>{project.name}</h1>

            <span
              className={`project-status-badge project-status-${project.status}`}
            >
              {project.status}
            </span>
          </div>

          <p>{project.description || "No project description provided."}</p>
        </div>

        <button
          type="button"
          className="project-back-button"
          onClick={() => navigate("/projects")}
        >
          ← Back to projects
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

      <section className="project-form-section project-files-section">
        <div className="project-form-heading">
          <h2>Project Files</h2>
          <p>
            Discover project files, analyze their structure, and prepare them
            for AI knowledge retrieval.
          </p>
        </div>

        {/* Project Scanner */}
        <div className="project-scanner-panel">
          <div className="project-form-heading">
            <h3>Project Scanner</h3>
            <p>Discover eligible files and understand the project structure.</p>
          </div>

          <div className="project-scanner-controls">
            <button
              type="button"
              className="project-create-button"
              onClick={handleScanProject}
              disabled={
                !project?.rootDirectory?.trim() || scanLoading || indexing
              }
            >
              {scanLoading ? "Scanning..." : "Scan Project"}
            </button>

            {!project?.rootDirectory?.trim() && (
              <p className="projects-error" role="alert">
                No root directory is configured. Edit this project and add its
                directory first.
              </p>
            )}
          </div>

          {scanError && (
            <p className="projects-error" role="alert">
              {scanError}
            </p>
          )}

          {scanResult && (
            <div className="project-scan-results">
              <div className="project-scan-heading">
                <div>
                  <h3>Scan Results</h3>
                  <p>Overview of discovered project files.</p>
                </div>
                <span className="project-scan-success">Scan complete</span>
              </div>

              <div className="project-scan-summary">
                <article className="project-scan-stat">
                  <span>Discovered Files</span>
                  <strong>{scanResult.total_files.toLocaleString()}</strong>
                </article>

                <article className="project-scan-stat">
                  <span>Total Size</span>
                  <strong>
                    {(scanResult.total_size / (1024 * 1024)).toFixed(2)} MB
                  </strong>
                </article>

                <article className="project-scan-stat">
                  <span>File Types</span>
                  <strong>{Object.keys(scanResult.file_types).length}</strong>
                </article>
              </div>

              <details className="project-scan-types" open>
                <summary>
                  <span>File Types</span>
                  <span>{Object.keys(scanResult.file_types).length} types</span>
                </summary>

                <div className="project-file-types-list">
                  {Object.entries(scanResult.file_types)
                    .sort((a, b) => b[1] - a[1])
                    .map(([extension, count]) => (
                      <div className="project-file-type" key={extension}>
                        <span>{extension}</span>
                        <strong>{count} files</strong>
                      </div>
                    ))}
                </div>
              </details>
            </div>
          )}
        </div>

        {/* Project Knowledge */}
        <div className="project-knowledge-content">
          <div className="project-form-heading">
            <h3>Project Knowledge</h3>
            <p>
              Index discovered files and store their contents for future AI
              retrieval.
            </p>
          </div>

          <div className="project-scanner-controls">
            <button
              type="button"
              className="project-create-button"
              onClick={handleIndexProject}
              disabled={
                !scanResult ||
                scanResult.files.length === 0 ||
                scanLoading ||
                indexing ||
                knowledgeLoading
              }
            >
              {indexing ? "Indexing..." : "Index Project Files"}
            </button>

            {!scanResult && (
              <p>Scan the project first to discover eligible files.</p>
            )}
          </div>

          {indexing && (
            <div className="project-knowledge-progress">
              <p>
                Indexing progress: {indexingProgress.completed} /{" "}
                {indexingProgress.total} files
              </p>

              <progress
                value={indexingProgress.completed}
                max={indexingProgress.total || 1}
              />
            </div>
          )}

          {knowledgeError && (
            <p className="projects-error" role="alert">
              {knowledgeError}
            </p>
          )}

          {indexingMessage && <p role="status">{indexingMessage}</p>}
        </div>

        {/* One shared file list */}
        {scanResult && (
          <div className="project-scan-files">
            <div className="project-scan-files-heading">
              <div>
                <h3>Project Files</h3>
                <p>
                  {
                    scanResult.files.filter(
                      (file) =>
                        fileStatuses[normalizeFilePath(file.path)] ===
                        "indexed",
                    ).length
                  }{" "}
                  current ·{" "}
                  {
                    scanResult.files.filter(
                      (file) =>
                        fileStatuses[normalizeFilePath(file.path)] ===
                        "outdated",
                    ).length
                  }{" "}
                  outdated ·{" "}
                  {
                    scanResult.files.filter(
                      (file) =>
                        fileStatuses[normalizeFilePath(file.path)] ===
                        "not-indexed",
                    ).length
                  }{" "}
                  not indexed
                </p>
              </div>

              <span>{scanResult.files.length} files</span>
            </div>

            {checkingFreshness && (
              <p role="status">Checking file freshness...</p>
            )}

            {knowledgeLoading ? (
              <p>Loading knowledge documents...</p>
            ) : scanResult.files.length === 0 ? (
              <p>No eligible files were discovered in this project.</p>
            ) : (
              <div className="project-scan-file-list">
                {scanResult.files.map((file) => {
                  const normalizedPath = normalizeFilePath(file.path);

                  const indexedDocument = knowledgeDocuments.find(
                    (document) =>
                      normalizeFilePath(document.filePath) === normalizedPath,
                  );

                  const fileStatus =
                    fileStatuses[normalizedPath] ?? "not-indexed";

                  const statusLabels: Record<FileKnowledgeStatus, string> = {
                    indexed: "Indexed",
                    outdated: "Outdated",
                    "not-indexed": "Not indexed",
                    unavailable: "Unable to check",
                  };

                  return (
                    <div className="project-scan-file" key={file.path}>
                      <div>
                        <span>{file.path}</span>

                        {indexedDocument && (
                          <small>
                            Last indexed:{" "}
                            {new Date(
                              indexedDocument.indexedAt,
                            ).toLocaleString()}
                          </small>
                        )}
                      </div>

                      <div>
                        <span>{(file.size / 1024).toFixed(1)} KB</span>

                        <span
                          className={`project-file-status is-${fileStatus}`}
                        >
                          {statusLabels[fileStatus]}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="project-form-section project-memories-section">
        <details className="project-memories-panel" open>
          <summary className="project-memories-summary">
            <div>
              <h2>Project Memories</h2>
              <p>Memories associated with {project.name}.</p>
            </div>

            <span className="project-memories-count">
              {memories.length} memories
            </span>
          </summary>

          <div className="project-memories-content">
            {memoriesLoading ? (
              <p>Loading project memories...</p>
            ) : memoriesError ? (
              <p className="projects-error">{memoriesError}</p>
            ) : memories.length === 0 ? (
              <p>No memories are linked to this project yet.</p>
            ) : (
              <div className="project-details-content project-memories-list">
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
          </div>
        </details>
      </section>
    </main>
  );
}
export default ProjectDetails;
