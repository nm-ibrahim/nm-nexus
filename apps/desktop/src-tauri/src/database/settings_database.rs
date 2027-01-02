use rusqlite::{Connection, OptionalExtension};

pub fn initialize_settings_table(
    connection: &Connection,
) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        "
    )?;

    Ok(())
}

pub fn save_setting(
    connection: &Connection,
    key: &str,
    value: &str,
) -> Result<(), String> {
    connection.execute(
        "
        INSERT INTO settings (key, value, updated_at)
        VALUES (?1, ?2, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            updated_at = CURRENT_TIMESTAMP
        ",
        rusqlite::params![key, value],
    ).map_err(|error| error.to_string())?;

    Ok(())
}

pub fn get_setting(
    connection: &Connection,
    key: &str,
) -> Result<Option<String>, String> {
    connection.query_row(
        "SELECT value FROM settings WHERE key = ?1",
        [key],
        |row| row.get(0),
    ).optional().map_err(|error| error.to_string())
}
