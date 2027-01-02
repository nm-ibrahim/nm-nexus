use keyring::Entry;

const SERVICE_NAME: &str = "com.nm-nexus";

fn validate_reference(reference: &str) -> Result<(), String> {
    if reference.trim().is_empty() || reference.len() > 128 || reference != reference.trim() {
        return Err("Invalid credential reference.".to_string());
    }

    Ok(())
}

#[tauri::command]
pub fn save_credential(reference: String, credential: String) -> Result<(), String> {
    validate_reference(&reference)?;

    if credential.is_empty() {
        return Err("Credential cannot be empty.".to_string());
    }

    let entry = Entry::new(SERVICE_NAME, &reference).map_err(|_|
        "Unable to access secure credential storage.".to_string()
    )?;

    entry.set_password(&credential).map_err(|_| "Unable to save credential securely.".to_string())
}

#[tauri::command]
pub fn get_credential(reference: String) -> Result<Option<String>, String> {
    validate_reference(&reference)?;

    let entry = Entry::new(SERVICE_NAME, &reference).map_err(|_|
        "Unable to access secure credential storage.".to_string()
    )?;

    match entry.get_password() {
        Ok(credential) => Ok(Some(credential)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(_) => Err("Unable to retrieve credential securely.".to_string()),
    }
}

#[tauri::command]
pub fn delete_credential(reference: String) -> Result<(), String> {
    validate_reference(&reference)?;

    let entry = Entry::new(SERVICE_NAME, &reference).map_err(|_|
        "Unable to access secure credential storage.".to_string()
    )?;

    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err("Unable to delete credential securely.".to_string()),
    }
}
