use rusqlite::{ Connection, OptionalExtension };
use serde::{ Deserialize, Serialize };

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelConfigurationRecord {
    pub provider_id: String,
    pub model_id: String,
    pub capabilities: Vec<String>,
    pub cost_per_1k_tokens: Option<f64>,
    pub override_enabled: bool,
}

pub fn initialize_model_configuration_table(
    connection: &Connection
) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS model_configurations (
            provider_id TEXT NOT NULL,
            model_id TEXT NOT NULL,
            capabilities TEXT NOT NULL DEFAULT '[]',
            cost_per_1k_tokens REAL,
            override_enabled INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (provider_id, model_id)
        );
        "
    )?;

    let has_override_column = {
        let mut statement = connection.prepare("PRAGMA table_info(model_configurations)")?;

        let columns = statement.query_map([], |row| { row.get::<_, String>(1) })?;

        columns
            .collect::<Result<Vec<_>, _>>()?
            .iter()
            .any(|column| column == "override_enabled")
    };

    if !has_override_column {
        connection.execute(
            "
            ALTER TABLE model_configurations
            ADD COLUMN override_enabled INTEGER NOT NULL DEFAULT 1
            ",
            []
        )?;
    }

    Ok(())
}

pub fn save_model_configuration(
    connection: &Connection,
    configuration: &ModelConfigurationRecord
) -> Result<(), String> {
    let capabilities = serde_json
        ::to_string(&configuration.capabilities)
        .map_err(|error| error.to_string())?;

    connection
        .execute(
            "
            INSERT INTO model_configurations (
                provider_id,
                model_id,
                capabilities,
                cost_per_1k_tokens,
                override_enabled
            )
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(provider_id, model_id) DO UPDATE SET
                capabilities = excluded.capabilities,
                cost_per_1k_tokens = excluded.cost_per_1k_tokens,
                override_enabled = excluded.override_enabled
            ",
            rusqlite::params![
                configuration.provider_id,
                configuration.model_id,
                capabilities,
                configuration.cost_per_1k_tokens,
                configuration.override_enabled
            ]
        )
        .map_err(|error| error.to_string())?;

    Ok(())
}

pub fn get_model_configuration(
    connection: &Connection,
    provider_id: &str,
    model_id: &str
) -> Result<Option<ModelConfigurationRecord>, String> {
    connection
        .query_row(
            "
            SELECT
                provider_id,
                model_id,
                capabilities,
                cost_per_1k_tokens,
                override_enabled
            FROM model_configurations
            WHERE provider_id = ?1 AND model_id = ?2
            ",
            rusqlite::params![provider_id, model_id],
            |row| {
                let capabilities_json: String = row.get(2)?;

                let capabilities = serde_json
                    ::from_str(&capabilities_json)
                    .map_err(|error| {
                        rusqlite::Error::FromSqlConversionFailure(
                            2,
                            rusqlite::types::Type::Text,
                            Box::new(error)
                        )
                    })?;

                Ok(ModelConfigurationRecord {
                    provider_id: row.get(0)?,
                    model_id: row.get(1)?,
                    capabilities,
                    cost_per_1k_tokens: row.get(3)?,
                    override_enabled: row.get(4)?,
                })
            }
        )
        .optional()
        .map_err(|error| error.to_string())
}

pub fn get_model_configurations(
    connection: &Connection,
    provider_id: Option<&str>
) -> Result<Vec<ModelConfigurationRecord>, String> {
    let mut statement = connection
        .prepare(
            "
            SELECT
                provider_id,
                model_id,
                capabilities,
                cost_per_1k_tokens,
                override_enabled
            FROM model_configurations
            WHERE (?1 IS NULL OR provider_id = ?1)
            ORDER BY provider_id, model_id
            "
        )
        .map_err(|error| error.to_string())?;

    let rows = statement
        .query_map([provider_id], |row| {
            let capabilities_json: String = row.get(2)?;

            let capabilities = serde_json
                ::from_str(&capabilities_json)
                .map_err(|error| {
                    rusqlite::Error::FromSqlConversionFailure(
                        2,
                        rusqlite::types::Type::Text,
                        Box::new(error)
                    )
                })?;

            Ok(ModelConfigurationRecord {
                provider_id: row.get(0)?,
                model_id: row.get(1)?,
                capabilities,
                cost_per_1k_tokens: row.get(3)?,
                override_enabled: row.get(4)?,
            })
        })
        .map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

pub fn delete_model_configuration(
    connection: &Connection,
    provider_id: &str,
    model_id: &str
) -> Result<bool, String> {
    let rows_affected = connection
        .execute(
            "
            DELETE FROM model_configurations
            WHERE provider_id = ?1 AND model_id = ?2
            ",
            rusqlite::params![provider_id, model_id]
        )
        .map_err(|error| error.to_string())?;

    Ok(rows_affected > 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn create_test_database() -> Connection {
        let connection = Connection::open_in_memory().unwrap();
        initialize_model_configuration_table(&connection).unwrap();
        connection
    }

    fn create_test_configuration() -> ModelConfigurationRecord {
        ModelConfigurationRecord {
            provider_id: "openai".to_string(),
            model_id: "gpt-test".to_string(),
            capabilities: vec!["text".to_string(), "code".to_string()],
            cost_per_1k_tokens: Some(0.01),
            override_enabled: true,
        }
    }

    #[test]
    fn saves_and_retrieves_model_configuration() {
        let connection = create_test_database();
        let configuration = create_test_configuration();

        save_model_configuration(&connection, &configuration).unwrap();

        let result = get_model_configuration(&connection, "openai", "gpt-test").unwrap();

        let result = result.unwrap();

        assert_eq!(result.capabilities, configuration.capabilities);
        assert_eq!(result.override_enabled, configuration.override_enabled);
    }

    #[test]
    fn updates_existing_model_configuration() {
        let connection = create_test_database();
        let mut configuration = create_test_configuration();

        save_model_configuration(&connection, &configuration).unwrap();

        configuration.capabilities = vec!["text".to_string()];
        configuration.cost_per_1k_tokens = Some(0.02);
        configuration.override_enabled = false;

        save_model_configuration(&connection, &configuration).unwrap();

        let result = get_model_configuration(&connection, "openai", "gpt-test").unwrap().unwrap();

        assert_eq!(result.capabilities, vec!["text"]);
        assert_eq!(result.cost_per_1k_tokens, Some(0.02));
        assert!(!result.override_enabled);
    }

    #[test]
    fn lists_model_configurations_by_provider() {
        let connection = create_test_database();

        let configuration = create_test_configuration();
        save_model_configuration(&connection, &configuration).unwrap();

        let mut another = create_test_configuration();
        another.provider_id = "anthropic".to_string();
        another.model_id = "claude-test".to_string();

        save_model_configuration(&connection, &another).unwrap();

        let results = get_model_configurations(&connection, Some("openai")).unwrap();

        assert_eq!(results.len(), 1);
        assert_eq!(results[0].provider_id, "openai");
        assert_eq!(results[0].override_enabled, configuration.override_enabled);
    }

    #[test]
    fn deletes_model_configuration() {
        let connection = create_test_database();
        let configuration = create_test_configuration();

        save_model_configuration(&connection, &configuration).unwrap();

        let deleted = delete_model_configuration(&connection, "openai", "gpt-test").unwrap();

        assert!(deleted);

        let result = get_model_configuration(&connection, "openai", "gpt-test").unwrap();

        assert!(result.is_none());
    }
}
