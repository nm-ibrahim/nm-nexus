import { useEffect, useState } from "react";
import type {
  MemoryEntry,
  MemoryCategory,
  MemoryStatus,
  ProjectEntry,
} from "@nm-nexus/core";
import { memoryManager } from "../services/memoryService";
import { projectManager } from "../services/projectService";
import "./Memory.css";

function Memory() {
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<MemoryStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<MemoryCategory | "all">(
    "all",
  );
  const [projectFilter, setProjectFilter] = useState("all");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("user");
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [newProjectId, setNewProjectId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [updatingMemoryId, setUpdatingMemoryId] = useState<string | null>(null);

  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState<MemoryCategory>("user");
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadMemories = async () => {
      try {
        const results = await memoryManager.getAll();

        if (isMounted) {
          setMemories(results);
          setError(null);
        }
      } catch (err) {
        console.error("Failed to load memories:", err);

        if (isMounted) {
          setError("Unable to load memories.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void loadMemories();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadProjects = async () => {
      try {
        const loadedProjects = await projectManager.getAll();

        if (!cancelled) {
          setProjects(loadedProjects);
        }
      } catch (err) {
        console.error("Failed to load projects:", err);
      }
    };

    void loadProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshMemories = async () => {
    const results = await memoryManager.getAll();
    setMemories(results);
  };

  const filteredMemories = memories.filter((memory) => {
    const matchesStatus =
      statusFilter === "all" || memory.status === statusFilter;

    const matchesCategory =
      categoryFilter === "all" || memory.category === categoryFilter;

    const matchesProject =
      projectFilter === "all" ||
      (projectFilter === "general"
        ? !memory.projectId
        : memory.projectId === projectFilter);

    return matchesStatus && matchesCategory && matchesProject;
  });

  const pendingCount = memories.filter(
    (memory) => memory.status === "pending",
  ).length;

  const approvedCount = memories.filter(
    (memory) => memory.status === "approved",
  ).length;

  const disabledCount = memories.filter(
    (memory) => memory.status === "disabled",
  ).length;

  const handleCreateMemory = async () => {
    if (!newContent.trim()) return;

    try {
      setIsSaving(true);
      setError(null);

      await memoryManager.create({
        content: newContent.trim(),
        category: newCategory,
        source: "manual",
        projectId: newProjectId || undefined,
      });

      await refreshMemories();

      setNewContent("");
      setNewCategory("user");
      setNewProjectId("");
      setShowCreateForm(false);
    } catch (err) {
      console.error("Failed to create memory:", err);
      setError("Unable to save memory.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveMemory = async (id: string) => {
    try {
      setUpdatingMemoryId(id);
      setError(null);

      const success = await memoryManager.approve(id);

      if (!success) {
        throw new Error("Memory could not be approved.");
      }

      await refreshMemories();
    } catch (err) {
      console.error("Failed to approve memory:", err);
      setError("Unable to approve memory.");
    } finally {
      setUpdatingMemoryId(null);
    }
  };

  const handleDisableMemory = async (id: string) => {
    try {
      setUpdatingMemoryId(id);
      setError(null);

      const success = await memoryManager.disable(id);

      if (!success) {
        throw new Error("Memory could not be disabled.");
      }

      await refreshMemories();
    } catch (err) {
      console.error("Failed to disable memory:", err);
      setError("Unable to disable memory.");
    } finally {
      setUpdatingMemoryId(null);
    }
  };

  const handleEnableMemory = async (id: string) => {
    try {
      setUpdatingMemoryId(id);
      setError(null);

      const success = await memoryManager.enable(id);

      if (!success) {
        throw new Error("Memory could not be enabled.");
      }

      await refreshMemories();
    } catch (err) {
      console.error("Failed to enable memory:", err);
      setError("Unable to enable memory.");
    } finally {
      setUpdatingMemoryId(null);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this memory?",
    );

    if (!confirmed) return;

    try {
      setUpdatingMemoryId(id);
      setError(null);

      const success = await memoryManager.delete(id);

      if (!success) {
        throw new Error("Memory could not be deleted.");
      }

      await refreshMemories();
    } catch (err) {
      console.error("Failed to delete memory:", err);
      setError("Unable to delete memory.");
    } finally {
      setUpdatingMemoryId(null);
    }
  };

  const handleStartEditing = (memory: MemoryEntry) => {
    setEditingMemoryId(memory.id);
    setEditContent(memory.content);
    setEditCategory(memory.category);
    setError(null);
  };

  const handleCancelEditing = () => {
    setEditingMemoryId(null);
    setEditContent("");
    setEditCategory("user");
  };

  const handleSaveEdit = async (id: string) => {
    if (!editContent.trim()) {
      setError("Memory content cannot be empty.");
      return;
    }

    try {
      setIsEditing(true);
      setUpdatingMemoryId(id);
      setError(null);

      const updatedMemory = await memoryManager.update(id, {
        content: editContent.trim(),
        category: editCategory,
      });

      if (!updatedMemory) {
        throw new Error("Memory could not be updated.");
      }

      await refreshMemories();
      handleCancelEditing();
    } catch (err) {
      console.error("Failed to update memory:", err);
      setError("Unable to update memory.");
    } finally {
      setIsEditing(false);
      setUpdatingMemoryId(null);
    }
  };

  return (
    <section className="memory-page">
      <header className="page-header">
        <div>
          <h1>Memory Manager</h1>
          <p>Manage what NM Nexus remembers.</p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm(!showCreateForm)}
        >
          {showCreateForm ? "Cancel" : "+ Add Memory"}
        </button>
      </header>

      <div className="memory-overview">
        <article className="memory-stat">
          <h3>Total Memories</h3>
          <p>{memories.length}</p>
        </article>

        <article className="memory-stat">
          <h3>Pending</h3>
          <p>{pendingCount}</p>
        </article>

        <article className="memory-stat">
          <h3>Approved</h3>
          <p>{approvedCount}</p>
        </article>

        <article className="memory-stat">
          <h3>Disabled</h3>
          <p>{disabledCount}</p>
        </article>
      </div>

      {showCreateForm && (
        <section className="memory-create-form">
          <h2>Create Memory</h2>
          <p>Choose what NM Nexus should remember.</p>

          <textarea
            placeholder="What should NM Nexus remember?"
            value={newContent}
            onChange={(event) => setNewContent(event.target.value)}
            rows={4}
          />

          <label htmlFor="memory-category">Memory category</label>

          <select
            id="memory-category"
            value={newCategory}
            onChange={(event) =>
              setNewCategory(event.target.value as MemoryCategory)
            }
          >
            <option value="user">User</option>
            <option value="preference">Preference</option>
            <option value="conversation">Conversation</option>
            <option value="project">Project</option>
            <option value="learning">Learning</option>
          </select>

          <label htmlFor="memory-project">Project (optional)</label>

          <select
            id="memory-project"
            value={newProjectId}
            onChange={(event) => setNewProjectId(event.target.value)}
          >
            <option value="">General memory (no project)</option>

            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCreateMemory}
            disabled={isSaving || !newContent.trim()}
          >
            {isSaving ? "Saving..." : "Save Memory"}
          </button>
        </section>
      )}

      <section className="memory-content">
        <div className="memory-toolbar">
          <h2>Stored Memories</h2>

          <div className="memory-filters">
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as MemoryStatus | "all")
              }
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="disabled">Disabled</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value as MemoryCategory | "all")
              }
            >
              <option value="all">All categories</option>
              <option value="user">User</option>
              <option value="preference">Preference</option>
              <option value="conversation">Conversation</option>
              <option value="project">Project</option>
              <option value="learning">Learning</option>
            </select>

            <select
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
            >
              <option value="all">All projects</option>
              <option value="general">General memories</option>

              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="memory-error">{error}</p>}

        {isLoading ? (
          <p>Loading memories...</p>
        ) : filteredMemories.length === 0 ? (
          <p>No memories found.</p>
        ) : (
          <div className="memory-list">
            {filteredMemories.map((memory) => (
              <article className="memory-card" key={memory.id}>
                <div>
                  {editingMemoryId === memory.id ? (
                    <div className="memory-edit-form">
                      <h3>Edit Memory</h3>

                      <textarea
                        value={editContent}
                        onChange={(event) => setEditContent(event.target.value)}
                        rows={4}
                        placeholder="Edit memory content..."
                      />

                      <select
                        value={editCategory}
                        onChange={(event) =>
                          setEditCategory(event.target.value as MemoryCategory)
                        }
                      >
                        <option value="user">User</option>
                        <option value="preference">Preference</option>
                        <option value="conversation">Conversation</option>
                        <option value="project">Project</option>
                        <option value="learning">Learning</option>
                      </select>

                      <div className="memory-actions">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(memory.id)}
                          disabled={isEditing || !editContent.trim()}
                        >
                          {isEditing ? "Saving..." : "Save Changes"}
                        </button>

                        <button
                          type="button"
                          className="memory-disable-button"
                          onClick={handleCancelEditing}
                          disabled={isEditing}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3>{memory.category}</h3>

                      <p>{memory.content}</p>

                      <small>
                        {memory.source} · {memory.status}
                      </small>

                      <small className="memory-project-label">
                        Project:{" "}
                        {memory.projectId
                          ? (projects.find(
                              (project) => project.id === memory.projectId,
                            )?.name ?? "Project unavailable")
                          : "General memory"}
                      </small>

                      <div className="memory-actions">
                        <button
                          type="button"
                          onClick={() => handleStartEditing(memory)}
                          disabled={
                            updatingMemoryId !== null ||
                            editingMemoryId !== null
                          }
                        >
                          Edit
                        </button>

                        {memory.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => handleApproveMemory(memory.id)}
                            disabled={updatingMemoryId !== null}
                          >
                            {updatingMemoryId === memory.id
                              ? "Approving..."
                              : "Approve"}
                          </button>
                        )}

                        {memory.status === "approved" && (
                          <button
                            type="button"
                            className="memory-disable-button"
                            onClick={() => handleDisableMemory(memory.id)}
                            disabled={updatingMemoryId !== null}
                          >
                            {updatingMemoryId === memory.id
                              ? "Disabling..."
                              : "Disable"}
                          </button>
                        )}

                        {memory.status === "disabled" && (
                          <button
                            type="button"
                            onClick={() => handleEnableMemory(memory.id)}
                            disabled={updatingMemoryId !== null}
                          >
                            {updatingMemoryId === memory.id
                              ? "Enabling..."
                              : "Enable"}
                          </button>
                        )}

                        <button
                          type="button"
                          className="memory-delete-button"
                          onClick={() => handleDeleteMemory(memory.id)}
                          disabled={
                            updatingMemoryId !== null ||
                            editingMemoryId !== null
                          }
                        >
                          {updatingMemoryId === memory.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

export default Memory;
