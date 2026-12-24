use serde::{ Deserialize, Serialize };
use rusqlite::OptionalExtension;
use rusqlite::Connection;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecord {
    pub id: String,
    pub name: String,
    pub description: String,
    pub root_directory: Option<String>,
    pub technologies: Vec<String>,
    pub status: String,
    pub created_at: String,
    pub updated_at: String,
}

pub fn initialize_project_table(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            root_directory TEXT,
            technologies TEXT NOT NULL DEFAULT '[]',
            status TEXT NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'paused', 'completed')),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_projects_status
        ON projects(status);
        "
    )?;

    Ok(())
}

pub fn save_project(connection: &Connection, project: &ProjectRecord) -> Result<(), String> {
    let technologies = serde_json
        ::to_string(&project.technologies)
        .map_err(|error| error.to_string())?;

    connection
        .execute(
            "
        INSERT INTO projects (
            id,
            name,
            description,
            root_directory,
            technologies,
            status,
            created_at,
            updated_at
        )
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            description = excluded.description,
            root_directory = excluded.root_directory,
            technologies = excluded.technologies,
            status = excluded.status,
            updated_at = excluded.updated_at
        ",
            rusqlite::params![
                project.id,
                project.name,
                project.description,
                project.root_directory,
                technologies,
                project.status,
                project.created_at,
                project.updated_at
            ]
        )
        .map_err(|error| error.to_string())?;

    Ok(())
}

pub fn get_project(connection: &Connection, id: &str) -> Result<Option<ProjectRecord>, String> {
    connection
        .query_row(
            "
            SELECT
                id,
                name,
                description,
                root_directory,
                technologies,
                status,
                created_at,
                updated_at
            FROM projects
            WHERE id = ?1
            ",
            [id],
            |row| {
                let technologies_json: String = row.get(4)?;

                let technologies = serde_json::from_str(&technologies_json).unwrap_or_default();

                Ok(ProjectRecord {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    description: row.get(2)?,
                    root_directory: row.get(3)?,
                    technologies,
                    status: row.get(5)?,
                    created_at: row.get(6)?,
                    updated_at: row.get(7)?,
                })
            }
        )
        .optional()
        .map_err(|error| error.to_string())
}

pub fn get_all_projects(connection: &Connection) -> Result<Vec<ProjectRecord>, String> {
    let mut statement = connection
        .prepare(
            "
            SELECT
                id,
                name,
                description,
                root_directory,
                technologies,
                status,
                created_at,
                updated_at
            FROM projects
            ORDER BY updated_at DESC
            "
        )
        .map_err(|error| error.to_string())?;

    let projects = statement
        .query_map([], |row| {
            let technologies_json: String = row.get(4)?;

            let technologies = serde_json::from_str(&technologies_json).unwrap_or_default();

            Ok(ProjectRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                root_directory: row.get(3)?,
                technologies,
                status: row.get(5)?,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|error| error.to_string())?;

    projects.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

pub fn delete_project(connection: &Connection, id: &str) -> Result<bool, String> {
    let deleted = connection
        .execute("DELETE FROM projects WHERE id = ?1", [id])
        .map_err(|error| error.to_string())?;

    Ok(deleted > 0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    fn setup_database() -> Connection {
        let connection = Connection::open_in_memory().unwrap();
        initialize_project_table(&connection).unwrap();
        connection
    }

    fn sample_project() -> ProjectRecord {
        ProjectRecord {
            id: "project-1".to_string(),
            name: "NM Nexus".to_string(),
            description: "Personal AI desktop assistant".to_string(),
            root_directory: Some("C:/projects/nm-nexus".to_string()),
            technologies: vec!["Rust".to_string(), "React".to_string(), "TypeScript".to_string()],
            status: "active".to_string(),
            created_at: "2026-12-23T10:00:00Z".to_string(),
            updated_at: "2026-12-23T10:00:00Z".to_string(),
        }
    }

    #[test]
    fn should_save_and_retrieve_project() {
        let connection = setup_database();
        let project = sample_project();

        save_project(&connection, &project).unwrap();

        let result = get_project(&connection, "project-1").unwrap();

        assert_eq!(result.unwrap().name, "NM Nexus");
    }

    #[test]
    fn should_return_none_for_missing_project() {
        let connection = setup_database();

        let result = get_project(&connection, "missing").unwrap();

        assert!(result.is_none());
    }

    #[test]
    fn should_list_all_projects() {
        let connection = setup_database();

        save_project(&connection, &sample_project()).unwrap();

        let projects = get_all_projects(&connection).unwrap();

        assert_eq!(projects.len(), 1);
    }

    #[test]
    fn should_delete_project() {
        let connection = setup_database();

        save_project(&connection, &sample_project()).unwrap();

        let deleted = delete_project(&connection, "project-1").unwrap();

        assert!(deleted);
        assert!(get_project(&connection, "project-1").unwrap().is_none());
    }

    #[test]
    fn should_update_existing_project() {
        let connection = setup_database();

        let mut project = sample_project();
        save_project(&connection, &project).unwrap();

        project.name = "NM Nexus Updated".to_string();
        project.description = "Updated project description".to_string();

        save_project(&connection, &project).unwrap();

        let projects = get_all_projects(&connection).unwrap();
        let updated = get_project(&connection, "project-1").unwrap().unwrap();

        assert_eq!(projects.len(), 1);
        assert_eq!(updated.name, "NM Nexus Updated");
        assert_eq!(updated.description, "Updated project description");
    }
}
