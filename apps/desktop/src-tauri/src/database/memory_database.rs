use rusqlite::{ params, Connection, OptionalExtension };
use serde::{ Deserialize, Serialize };
use std::path::Path;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryRecord {
    pub id: String,
    pub content: String,
    pub category: String,
    pub source: String,
    pub status: String,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
    pub project_id: Option<String>,
    pub metadata: Option<serde_json::Value>,
}

pub struct MemoryDatabase {
    pub connection: Mutex<Connection>,
}

impl MemoryDatabase {
    pub fn save_project(
        &self,
        project: &crate::database::project_database::ProjectRecord
    ) -> Result<(), String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        crate::database::project_database::save_project(&connection, project)
    }

    pub fn get_project(
        &self,
        id: &str
    ) -> Result<Option<crate::database::project_database::ProjectRecord>, String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        crate::database::project_database::get_project(&connection, id)
    }

    pub fn get_all_projects(
        &self
    ) -> Result<Vec<crate::database::project_database::ProjectRecord>, String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        crate::database::project_database::get_all_projects(&connection)
    }

    pub fn delete_project(&self, id: &str) -> Result<bool, String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        crate::database::project_database::delete_project(&connection, id)
    }
}

impl MemoryDatabase {
    pub fn new(path: &Path) -> Result<Self, rusqlite::Error> {
        let connection = Connection::open(path)?;

        connection.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS memories (
                id TEXT PRIMARY KEY,
                content TEXT NOT NULL,
                category TEXT NOT NULL CHECK (
                    category IN ('user', 'preference', 'conversation', 'project', 'learning')
                ),
                source TEXT NOT NULL CHECK (
                    source IN ('manual', 'conversation', 'project', 'system')
                ),
                status TEXT NOT NULL DEFAULT 'pending' CHECK (
                    status IN ('pending', 'approved', 'disabled')
                ),
                tags TEXT NOT NULL DEFAULT '[]',
                project_id TEXT,
                metadata TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_memories_category
            ON memories(category);

            CREATE INDEX IF NOT EXISTS idx_memories_status
            ON memories(status);

            CREATE INDEX IF NOT EXISTS idx_memories_project
            ON memories(project_id);
            "
        )?;

        crate::database::project_database::initialize_project_table(&connection)?;

        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    // Create or replace a memory.
    pub fn save(&self, memory: &MemoryRecord) -> Result<(), String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        let tags = serde_json::to_string(&memory.tags).map_err(|error| error.to_string())?;

        let metadata = memory.metadata
            .as_ref()
            .map(serde_json::to_string)
            .transpose()
            .map_err(|error| error.to_string())?;

        connection
            .execute(
                "
            INSERT INTO memories (
                id, content, category, source, status,
                tags, project_id, metadata, created_at, updated_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
            ON CONFLICT(id) DO UPDATE SET
                content = excluded.content,
                category = excluded.category,
                source = excluded.source,
                status = excluded.status,
                tags = excluded.tags,
                project_id = excluded.project_id,
                metadata = excluded.metadata,
                updated_at = excluded.updated_at
            ",
                params![
                    memory.id,
                    memory.content,
                    memory.category,
                    memory.source,
                    memory.status,
                    tags,
                    memory.project_id,
                    metadata,
                    memory.created_at,
                    memory.updated_at
                ]
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    // Retrieve a memory by ID.
    pub fn get_by_id(&self, id: &str) -> Result<Option<MemoryRecord>, String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        let result = connection
            .query_row(
                "
            SELECT id, content, category, source, status,
                   tags, project_id, metadata, created_at, updated_at
            FROM memories
            WHERE id = ?1
            ",
                params![id],
                |row| {
                    let tags_json: String = row.get(5)?;
                    let metadata_json: Option<String> = row.get(7)?;

                    Ok(MemoryRecord {
                        id: row.get(0)?,
                        content: row.get(1)?,
                        category: row.get(2)?,
                        source: row.get(3)?,
                        status: row.get(4)?,
                        tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                        project_id: row.get(6)?,
                        metadata: metadata_json.and_then(|json| serde_json::from_str(&json).ok()),
                        created_at: row.get(8)?,
                        updated_at: row.get(9)?,
                    })
                }
            )
            .optional()
            .map_err(|error| error.to_string())?;

        Ok(result)
    }

    // Retrieve all memories, optionally restricted to a project.
    pub fn get_all(&self) -> Result<Vec<MemoryRecord>, String> {
        self.get_all_by_project(None)
    }

    pub fn get_all_by_project(
        &self,
        project_id: Option<&str>
    ) -> Result<Vec<MemoryRecord>, String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        let mut statement = connection
            .prepare(
                "
                SELECT id, content, category, source, status,
                       tags, project_id, metadata, created_at, updated_at
                FROM memories
                WHERE (?1 IS NULL OR project_id = ?1)
                ORDER BY created_at DESC
                "
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(params![project_id], |row| {
                let tags_json: String = row.get(5)?;
                let metadata_json: Option<String> = row.get(7)?;

                Ok(MemoryRecord {
                    id: row.get(0)?,
                    content: row.get(1)?,
                    category: row.get(2)?,
                    source: row.get(3)?,
                    status: row.get(4)?,
                    tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                    project_id: row.get(6)?,
                    metadata: metadata_json.and_then(|json| serde_json::from_str(&json).ok()),
                    created_at: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })
            .map_err(|error| error.to_string())?;

        rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
    }

    // Delete a memory by ID.
    pub fn delete(&self, id: &str) -> Result<bool, String> {
        let connection = self.connection.lock().map_err(|error| error.to_string())?;

        let affected = connection
            .execute("DELETE FROM memories WHERE id = ?1", params![id])
            .map_err(|error| error.to_string())?;

        Ok(affected > 0)
    }
}
