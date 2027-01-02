mod database;
mod project_scanner;
mod credential_store;
use database::memory_database::MemoryDatabase;
use std::path::PathBuf;
use tauri::Manager;
use database::memory_database::MemoryRecord;
use database::project_database::ProjectRecord;
use tauri::State;

use serde::Serialize;
use std::thread;
use std::time::Duration;
use sysinfo::{ Disks, Networks, System };
use std::sync::OnceLock;
use battery::Manager as BatteryManager;

#[derive(Serialize)]
struct DeviceInfo {
    operating_system: String,
    os_version: String,
    architecture: String,
    hostname: String,
    app_name: String,
    app_version: String,
    environment: String,
}

#[derive(Serialize)]
struct MemoryInfo {
    total_memory: u64,
    used_memory: u64,
    available_memory: u64,
    usage_percentage: f64,
}

#[derive(Serialize)]
struct CpuCoreInfo {
    name: String,
    usage_percentage: f32,
}

#[derive(Serialize)]
struct CpuInfo {
    brand: String,
    logical_cores: usize,
    usage_percentage: f32,
    cores: Vec<CpuCoreInfo>,
}

#[derive(Serialize)]
struct DiskInfo {
    name: String,
    mount_point: String,
    file_system: String,
    total_space: u64,
    used_space: u64,
    available_space: u64,
    usage_percentage: f64,
}

#[derive(Serialize)]
struct NetworkInfo {
    name: String,
    total_received: u64,
    total_transmitted: u64,
}

#[derive(Serialize)]
struct BatteryInfo {
    percentage: f32,
    state: String,
    is_charging: bool,
    energy: f32,
    energy_full: f32,
    energy_full_design: f32,
    power: f32,
}

#[tauri::command]
fn get_device_info() -> DeviceInfo {
    static HOSTNAME: OnceLock<String> = OnceLock::new();

    let hostname = HOSTNAME.get_or_init(|| {
        System::host_name().unwrap_or_else(|| "Unknown device".to_string())
    }).clone();

    let os_version = System::long_os_version().unwrap_or_else(|| "Unknown version".to_string());

    DeviceInfo {
        operating_system: System::name().unwrap_or_else(|| std::env::consts::OS.to_string()),
        os_version,
        architecture: std::env::consts::ARCH.to_string(),
        hostname,
        app_name: "NM Nexus".to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        environment: if cfg!(debug_assertions) {
            "development".to_string()
        } else {
            "production".to_string()
        },
    }
}

#[tauri::command]
fn get_system_info() -> String {
    format!("NM Nexus is running on {}.", std::env::consts::OS)
}

#[tauri::command]
fn get_memory_info() -> MemoryInfo {
    let mut system = System::new();
    system.refresh_memory();

    let total = system.total_memory();
    let used = system.used_memory();
    let available = total.saturating_sub(used);

    let percentage = if total > 0 { ((used as f64) / (total as f64)) * 100.0 } else { 0.0 };

    MemoryInfo {
        total_memory: total,
        used_memory: used,
        available_memory: available,
        usage_percentage: percentage,
    }
}

#[tauri::command]
fn get_cpu_info() -> CpuInfo {
    let mut system = System::new();

    system.refresh_cpu_all();
    thread::sleep(Duration::from_millis(200));
    system.refresh_cpu_all();

    let cpus = system.cpus();

    let brand = cpus
        .first()
        .map(|cpu| cpu.brand().to_string())
        .unwrap_or_else(|| "Unknown CPU".to_string());

    let logical_cores = cpus.len();

    let usage_percentage = if logical_cores > 0 {
        cpus
            .iter()
            .map(|cpu| cpu.cpu_usage())
            .sum::<f32>() / (logical_cores as f32)
    } else {
        0.0
    };

    let cores = cpus
        .iter()
        .enumerate()
        .map(|(index, cpu)| CpuCoreInfo {
            name: format!("Core {}", index + 1),
            usage_percentage: cpu.cpu_usage(),
        })
        .collect();

    CpuInfo {
        brand,
        logical_cores,
        usage_percentage,
        cores,
    }
}

#[tauri::command]
fn get_disk_info() -> Vec<DiskInfo> {
    let mut disks = Disks::new_with_refreshed_list();
    disks.refresh(true);

    disks
        .list()
        .iter()
        .map(|disk| {
            let total = disk.total_space();
            let available = disk.available_space();
            let used = total.saturating_sub(available);

            let percentage = if total > 0 { ((used as f64) / (total as f64)) * 100.0 } else { 0.0 };

            DiskInfo {
                name: disk.name().to_string_lossy().into_owned(),
                mount_point: disk.mount_point().to_string_lossy().into_owned(),
                file_system: disk.file_system().to_string_lossy().into_owned(),
                total_space: total,
                used_space: used,
                available_space: available,
                usage_percentage: percentage,
            }
        })
        .collect()
}

#[tauri::command]
fn get_network_info() -> Vec<NetworkInfo> {
    let networks = Networks::new_with_refreshed_list();

    networks
        .iter()
        .map(|(name, network)| NetworkInfo {
            name: name.to_string(),
            total_received: network.total_received(),
            total_transmitted: network.total_transmitted(),
        })
        .collect()
}

#[tauri::command]
async fn get_network_status() -> String {
    let networks = Networks::new_with_refreshed_list();

    if networks.is_empty() {
        return "disconnected".to_string();
    }

    let client = match
        tauri_plugin_http::reqwest::Client::builder().timeout(Duration::from_secs(3)).build()
    {
        Ok(client) => client,
        Err(_) => {
            return "unavailable".to_string();
        }
    };

    match client.get("https://connectivitycheck.gstatic.com/generate_204").send().await {
        Ok(response) if response.status().is_success() => { "connected".to_string() }
        _ => "unavailable".to_string(),
    }
}

#[tauri::command]
fn get_battery_info() -> Result<Vec<BatteryInfo>, String> {
    let manager = BatteryManager::new().map_err(|error| error.to_string())?;

    let batteries = manager.batteries().map_err(|error| error.to_string())?;

    let mut results = Vec::new();

    for battery in batteries {
        let battery = battery.map_err(|error| error.to_string())?;

        let state = format!("{:?}", battery.state());

        results.push(BatteryInfo {
            percentage: battery.state_of_charge().value * 100.0,
            is_charging: matches!(battery.state(), battery::State::Charging | battery::State::Full),
            state,
            energy: battery.energy().value,
            energy_full: battery.energy_full().value,
            energy_full_design: battery.energy_full_design().value,
            power: battery.energy_rate().value,
        });
    }

    Ok(results)
}

#[tauri::command]
fn save_setting(
    key: String,
    value: String,
    database: State<'_, MemoryDatabase>
) -> Result<(), String> {
    database.save_setting(&key, &value)
}

#[tauri::command]
fn get_setting(key: String, database: State<'_, MemoryDatabase>) -> Result<Option<String>, String> {
    database.get_setting(&key)
}

#[tauri::command]
fn save_model_configuration(
    configuration: crate::database::model_configuration_database::ModelConfigurationRecord,
    database: State<'_, MemoryDatabase>,
) -> Result<(), String> {
    database.save_model_configuration(&configuration)
}

#[tauri::command]
fn get_model_configurations(
    provider_id: Option<String>,
    database: State<'_, MemoryDatabase>,
) -> Result<
    Vec<crate::database::model_configuration_database::ModelConfigurationRecord>,
    String,
> {
    database.get_model_configurations(provider_id.as_deref())
}

#[tauri::command]
fn delete_model_configuration(
    provider_id: String,
    model_id: String,
    database: State<'_, MemoryDatabase>,
) -> Result<bool, String> {
    database.delete_model_configuration(&provider_id, &model_id)
}

#[tauri::command]
fn save_memory(memory: MemoryRecord, database: State<'_, MemoryDatabase>) -> Result<(), String> {
    database.save(&memory)
}

#[tauri::command]
fn get_memory(
    id: String,
    database: State<'_, MemoryDatabase>
) -> Result<Option<MemoryRecord>, String> {
    database.get_by_id(&id)
}

#[tauri::command]
fn get_all_memories(
    project_id: Option<String>,
    database: State<'_, MemoryDatabase>
) -> Result<Vec<MemoryRecord>, String> {
    database.get_all_by_project(project_id.as_deref())
}

#[tauri::command]
fn delete_memory(id: String, database: State<'_, MemoryDatabase>) -> Result<bool, String> {
    database.delete(&id)
}

#[tauri::command]
fn save_project(project: ProjectRecord, database: State<'_, MemoryDatabase>) -> Result<(), String> {
    database.save_project(&project)
}

#[tauri::command]
fn get_project(
    id: String,
    database: State<'_, MemoryDatabase>
) -> Result<Option<ProjectRecord>, String> {
    database.get_project(&id)
}

#[tauri::command]
fn get_all_projects(database: State<'_, MemoryDatabase>) -> Result<Vec<ProjectRecord>, String> {
    database.get_all_projects()
}

#[tauri::command]
fn delete_project(id: String, database: State<'_, MemoryDatabase>) -> Result<bool, String> {
    database.delete_project(&id)
}

#[tauri::command]
fn save_knowledge_document(
    document: database::knowledge_database::KnowledgeDocumentRecord,
    database: State<'_, MemoryDatabase>
) -> Result<(), String> {
    database.save_knowledge_document(&document)
}

#[tauri::command]
fn get_knowledge_document(
    id: String,
    database: State<'_, MemoryDatabase>
) -> Result<Option<database::knowledge_database::KnowledgeDocumentRecord>, String> {
    database.get_knowledge_document(&id)
}

#[tauri::command]
fn get_knowledge_documents_by_project(
    project_id: String,
    database: State<'_, MemoryDatabase>
) -> Result<Vec<database::knowledge_database::KnowledgeDocumentRecord>, String> {
    database.get_knowledge_documents_by_project(&project_id)
}

#[tauri::command]
fn delete_knowledge_document(
    id: String,
    database: State<'_, MemoryDatabase>
) -> Result<bool, String> {
    database.delete_knowledge_document(&id)
}

#[tauri::command]
fn delete_knowledge_by_project(
    project_id: String,
    database: State<'_, MemoryDatabase>
) -> Result<(), String> {
    database.delete_knowledge_by_project(&project_id)
}

#[tauri::command]
fn save_knowledge_chunks(
    chunks: Vec<database::knowledge_database::KnowledgeChunkRecord>,
    database: State<'_, MemoryDatabase>
) -> Result<(), String> {
    database.save_knowledge_chunks(&chunks)
}

#[tauri::command]
fn get_knowledge_chunks_by_document(
    document_id: String,
    database: State<'_, MemoryDatabase>
) -> Result<Vec<database::knowledge_database::KnowledgeChunkRecord>, String> {
    database.get_knowledge_chunks_by_document(&document_id)
}

#[tauri::command]
fn get_knowledge_chunks_by_project(
    project_id: String,
    database: State<'_, MemoryDatabase>
) -> Result<Vec<database::knowledge_database::KnowledgeChunkRecord>, String> {
    database.get_knowledge_chunks_by_project(&project_id)
}

#[tauri::command]
fn scan_project_directory(path: String) -> Result<project_scanner::scanner::ScanResult, String> {
    let root = PathBuf::from(path);

    project_scanner::scanner::scan_project(&root)
}

#[tauri::command]
fn read_project_file(root_path: String, relative_path: String) -> Result<String, String> {
    let root = PathBuf::from(root_path);

    project_scanner::reader::read_project_file(&root, &relative_path)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder
        ::default()
        .plugin(tauri_plugin_http::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;

            std::fs::create_dir_all(&app_data_dir)?;

            let database_path: PathBuf = app_data_dir.join("nm-nexus.db");

            let database = MemoryDatabase::new(&database_path)?;

            app.manage(database);

            if cfg!(debug_assertions) {
                app
                    .handle()
                    .plugin(
                        tauri_plugin_log::Builder::default().level(log::LevelFilter::Info).build()
                    )?;
            }

            Ok(())
        })
        .invoke_handler(
            tauri::generate_handler![
                get_system_info,
                get_device_info,
                get_memory_info,
                get_cpu_info,
                get_disk_info,
                get_battery_info,
                get_network_info,
                get_network_status,
                save_setting,
                get_setting,
                save_memory,
                get_memory,
                get_all_memories,
                delete_memory,
                save_project,
                get_project,
                get_all_projects,
                delete_project,
                scan_project_directory,
                read_project_file,
                save_knowledge_document,
                get_knowledge_document,
                get_knowledge_documents_by_project,
                delete_knowledge_document,
                delete_knowledge_by_project,
                save_knowledge_chunks,
                get_knowledge_chunks_by_document,
                get_knowledge_chunks_by_project,
                save_model_configuration,
                get_model_configurations,
                delete_model_configuration,
                credential_store::save_credential,
                credential_store::get_credential,
                credential_store::delete_credential
            ]
        )
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn create_test_database() -> MemoryDatabase {
        MemoryDatabase::new(std::path::Path::new(":memory:")).unwrap()
    }

    #[test]
    fn test_save_and_get_memory() {
        let database = create_test_database();

        let memory = MemoryRecord {
            id: "memory-1".to_string(),
            content: "I am learning Rust".to_string(),
            category: "learning".to_string(),
            source: "manual".to_string(),
            status: "pending".to_string(),
            tags: vec!["rust".to_string()],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        database.save(&memory).unwrap();

        let retrieved = database.get_by_id("memory-1").unwrap().unwrap();

        assert_eq!(retrieved.id, memory.id);
        assert_eq!(retrieved.content, memory.content);
        assert_eq!(retrieved.category, memory.category);
        assert_eq!(retrieved.tags, memory.tags);
    }

    #[test]
    fn test_get_all_memories() {
        let database = create_test_database();

        let memory = MemoryRecord {
            id: "memory-2".to_string(),
            content: "Learning TypeScript".to_string(),
            category: "learning".to_string(),
            source: "manual".to_string(),
            status: "pending".to_string(),
            tags: vec!["typescript".to_string()],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        database.save(&memory).unwrap();

        let memories = database.get_all().unwrap();

        assert_eq!(memories.len(), 1);
        assert_eq!(memories[0].id, "memory-2");
    }

    #[test]
    fn test_delete_memory() {
        let database = create_test_database();

        let memory = MemoryRecord {
            id: "memory-3".to_string(),
            content: "Temporary memory".to_string(),
            category: "user".to_string(),
            source: "manual".to_string(),
            status: "pending".to_string(),
            tags: vec![],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        database.save(&memory).unwrap();

        let deleted = database.delete("memory-3").unwrap();

        assert!(deleted);
        assert!(database.get_by_id("memory-3").unwrap().is_none());
    }

    #[test]
    fn test_update_existing_memory() {
        let database = create_test_database();

        let mut memory = MemoryRecord {
            id: "memory-4".to_string(),
            content: "Learning JavaScript".to_string(),
            category: "learning".to_string(),
            source: "manual".to_string(),
            status: "pending".to_string(),
            tags: vec![],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        database.save(&memory).unwrap();

        memory.content = "Learning TypeScript".to_string();
        memory.updated_at = "2026-12-22T18:30:00Z".to_string();

        database.save(&memory).unwrap();

        let updated = database.get_by_id("memory-4").unwrap().unwrap();

        assert_eq!(updated.content, "Learning TypeScript");
        assert_eq!(database.get_all().unwrap().len(), 1);
    }

    #[test]
    fn test_reject_invalid_memory_category() {
        let database = create_test_database();

        let memory = MemoryRecord {
            id: "memory-invalid".to_string(),
            content: "Invalid category test".to_string(),
            category: "unknown".to_string(),
            source: "manual".to_string(),
            status: "pending".to_string(),
            tags: vec![],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        let result = database.save(&memory);

        assert!(result.is_err());
    }

    #[test]
    fn test_reject_invalid_memory_status() {
        let database = create_test_database();

        let memory = MemoryRecord {
            id: "memory-invalid-status".to_string(),
            content: "Invalid status test".to_string(),
            category: "learning".to_string(),
            source: "manual".to_string(),
            status: "unknown".to_string(),
            tags: vec![],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        let result = database.save(&memory);

        assert!(result.is_err());
    }

    #[test]
    fn test_reject_invalid_memory_source() {
        let database = create_test_database();

        let memory = MemoryRecord {
            id: "memory-invalid-source".to_string(),
            content: "Invalid source test".to_string(),
            category: "learning".to_string(),
            source: "unknown".to_string(),
            status: "pending".to_string(),
            tags: vec![],
            created_at: "2026-12-22T18:00:00Z".to_string(),
            updated_at: "2026-12-22T18:00:00Z".to_string(),
            project_id: None,
            metadata: None,
        };

        let result = database.save(&memory);

        assert!(result.is_err());
    }

    #[test]
    fn test_get_memories_by_project() {
        let database = create_test_database();

        let memory_a = MemoryRecord {
            id: "memory-project-a".to_string(),
            content: "Project A development notes".to_string(),
            category: "project".to_string(),
            source: "project".to_string(),
            status: "approved".to_string(),
            tags: vec!["project-a".to_string()],
            created_at: "2026-12-24T08:00:00Z".to_string(),
            updated_at: "2026-12-24T08:00:00Z".to_string(),
            project_id: Some("project-a".to_string()),
            metadata: None,
        };

        let memory_b = MemoryRecord {
            id: "memory-project-b".to_string(),
            content: "Project B development notes".to_string(),
            category: "project".to_string(),
            source: "project".to_string(),
            status: "approved".to_string(),
            tags: vec!["project-b".to_string()],
            created_at: "2026-12-24T09:00:00Z".to_string(),
            updated_at: "2026-12-24T09:00:00Z".to_string(),
            project_id: Some("project-b".to_string()),
            metadata: None,
        };

        database.save(&memory_a).unwrap();
        database.save(&memory_b).unwrap();

        let memories = database.get_all_by_project(Some("project-a")).unwrap();

        assert_eq!(memories.len(), 1);
        assert_eq!(memories[0].id, "memory-project-a");
        assert_eq!(memories[0].project_id.as_deref(), Some("project-a"));
    }
}
