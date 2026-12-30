use rusqlite::{ params, Connection, OptionalExtension };
use serde::{ Deserialize, Serialize };

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgeDocumentRecord {
    pub id: String,
    pub project_id: String,
    pub file_path: String,
    pub file_name: String,
    pub file_type: String,
    pub content_hash: String,
    pub indexed_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgeChunkRecord {
    pub id: String,
    pub document_id: String,
    pub project_id: String,
    pub content: String,
    pub chunk_index: i64,
}

pub fn initialize_knowledge_tables(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS knowledge_documents (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_type TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            indexed_at TEXT NOT NULL,
            UNIQUE(project_id, file_path),
            FOREIGN KEY(project_id)
                REFERENCES projects(id)
                ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_knowledge_documents_project
        ON knowledge_documents(project_id);

        CREATE TABLE IF NOT EXISTS knowledge_chunks (
            id TEXT PRIMARY KEY,
            document_id TEXT NOT NULL,
            project_id TEXT NOT NULL,
            content TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            FOREIGN KEY(document_id)
                REFERENCES knowledge_documents(id)
                ON DELETE CASCADE,
            FOREIGN KEY(project_id)
                REFERENCES projects(id)
                ON DELETE CASCADE,
            UNIQUE(document_id, chunk_index)
        );

        CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_document
        ON knowledge_chunks(document_id);

        CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_project
        ON knowledge_chunks(project_id);
        "
    )?;

    Ok(())
}

pub fn save_document(
    connection: &Connection,
    document: &KnowledgeDocumentRecord
) -> Result<(), String> {
    connection
        .execute(
            "
        INSERT INTO knowledge_documents (
            id, project_id, file_path, file_name,
            file_type, content_hash, indexed_at
        )
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
        ON CONFLICT(id) DO UPDATE SET
            project_id = excluded.project_id,
            file_path = excluded.file_path,
            file_name = excluded.file_name,
            file_type = excluded.file_type,
            content_hash = excluded.content_hash,
            indexed_at = excluded.indexed_at
        ",
            params![
                document.id,
                document.project_id,
                document.file_path,
                document.file_name,
                document.file_type,
                document.content_hash,
                document.indexed_at
            ]
        )
        .map_err(|error| error.to_string())?;

    Ok(())
}

pub fn get_document_by_id(
    connection: &Connection,
    id: &str
) -> Result<Option<KnowledgeDocumentRecord>, String> {
    connection
        .query_row(
            "
        SELECT id, project_id, file_path, file_name,
               file_type, content_hash, indexed_at
        FROM knowledge_documents
        WHERE id = ?1
        ",
            params![id],
            |row| {
                Ok(KnowledgeDocumentRecord {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    file_path: row.get(2)?,
                    file_name: row.get(3)?,
                    file_type: row.get(4)?,
                    content_hash: row.get(5)?,
                    indexed_at: row.get(6)?,
                })
            }
        )
        .optional()
        .map_err(|error| error.to_string())
}

pub fn get_documents_by_project(
    connection: &Connection,
    project_id: &str
) -> Result<Vec<KnowledgeDocumentRecord>, String> {
    let mut statement = connection
        .prepare(
            "
        SELECT id, project_id, file_path, file_name,
               file_type, content_hash, indexed_at
        FROM knowledge_documents
        WHERE project_id = ?1
        ORDER BY indexed_at DESC
        "
        )
        .map_err(|error| error.to_string())?;

    let rows = statement
        .query_map(params![project_id], |row| {
            Ok(KnowledgeDocumentRecord {
                id: row.get(0)?,
                project_id: row.get(1)?,
                file_path: row.get(2)?,
                file_name: row.get(3)?,
                file_type: row.get(4)?,
                content_hash: row.get(5)?,
                indexed_at: row.get(6)?,
            })
        })
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

pub fn delete_document(connection: &Connection, id: &str) -> Result<bool, String> {
    let deleted = connection
        .execute("DELETE FROM knowledge_documents WHERE id = ?1", params![id])
        .map_err(|error| error.to_string())?;

    Ok(deleted > 0)
}

pub fn delete_by_project(connection: &Connection, project_id: &str) -> Result<(), String> {
    connection
        .execute("DELETE FROM knowledge_documents WHERE project_id = ?1", params![project_id])
        .map_err(|error| error.to_string())?;

    Ok(())
}

pub fn save_chunks(
    connection: &mut Connection,
    chunks: &[KnowledgeChunkRecord]
) -> Result<(), String> {
    let transaction = connection.transaction().map_err(|error| error.to_string())?;

    for chunk in chunks {
        transaction
            .execute(
                "
            INSERT INTO knowledge_chunks (
                id, document_id, project_id, content, chunk_index
            )
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(id) DO UPDATE SET
                document_id = excluded.document_id,
                project_id = excluded.project_id,
                content = excluded.content,
                chunk_index = excluded.chunk_index
            ",
                params![
                    chunk.id,
                    chunk.document_id,
                    chunk.project_id,
                    chunk.content,
                    chunk.chunk_index
                ]
            )
            .map_err(|error| error.to_string())?;
    }

    transaction.commit().map_err(|error| error.to_string())?;

    Ok(())
}

pub fn get_chunks_by_document(
    connection: &Connection,
    document_id: &str
) -> Result<Vec<KnowledgeChunkRecord>, String> {
    let mut statement = connection
        .prepare(
            "
        SELECT id, document_id, project_id, content, chunk_index
        FROM knowledge_chunks
        WHERE document_id = ?1
        ORDER BY chunk_index ASC
        "
        )
        .map_err(|error| error.to_string())?;

    let rows = statement
        .query_map(params![document_id], |row| {
            Ok(KnowledgeChunkRecord {
                id: row.get(0)?,
                document_id: row.get(1)?,
                project_id: row.get(2)?,
                content: row.get(3)?,
                chunk_index: row.get(4)?,
            })
        })
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

pub fn get_chunks_by_project(
    connection: &Connection,
    project_id: &str
) -> Result<Vec<KnowledgeChunkRecord>, String> {
    let mut statement = connection
        .prepare(
            "
        SELECT id, document_id, project_id, content, chunk_index
        FROM knowledge_chunks
        WHERE project_id = ?1
        ORDER BY document_id ASC, chunk_index ASC
        "
        )
        .map_err(|error| error.to_string())?;

    let rows = statement
        .query_map(params![project_id], |row| {
            Ok(KnowledgeChunkRecord {
                id: row.get(0)?,
                document_id: row.get(1)?,
                project_id: row.get(2)?,
                content: row.get(3)?,
                chunk_index: row.get(4)?,
            })
        })
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::project_database::initialize_project_table;

    #[test]
    fn deleting_project_cascades_to_knowledge() {
        let connection = Connection::open_in_memory().unwrap();

        connection.execute_batch("PRAGMA foreign_keys = ON;").unwrap();

        initialize_project_table(&connection).unwrap();
        initialize_knowledge_tables(&connection).unwrap();

        connection
            .execute(
                "INSERT INTO projects (
                id, name, description, root_directory,
                technologies, status, created_at, updated_at
            ) VALUES ('project-1', 'Test Project', '', NULL,
                      '[]', 'active', '2026-12-29', '2026-12-29')",
                []
            )
            .unwrap();

        connection
            .execute(
                "INSERT INTO knowledge_documents (
                id, project_id, file_path, file_name,
                file_type, content_hash, indexed_at
            ) VALUES (
                'doc-1', 'project-1', 'src/main.rs',
                'main.rs', 'rs', 'hash-123', '2026-12-29'
            )",
                []
            )
            .unwrap();

        connection
            .execute(
                "INSERT INTO knowledge_chunks (
                id, document_id, project_id, content, chunk_index
            ) VALUES (
                'chunk-1', 'doc-1', 'project-1',
                'fn main() {}', 0
            )",
                []
            )
            .unwrap();

        connection.execute("DELETE FROM projects WHERE id = 'project-1'", []).unwrap();

        let document_count: i64 = connection
            .query_row("SELECT COUNT(*) FROM knowledge_documents", [], |row| row.get(0))
            .unwrap();

        let chunk_count: i64 = connection
            .query_row("SELECT COUNT(*) FROM knowledge_chunks", [], |row| row.get(0))
            .unwrap();

        assert_eq!(document_count, 0);
        assert_eq!(chunk_count, 0);
    }
}
