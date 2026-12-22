
use serde::Serialize;
use std::thread;
use std::time::Duration;
use sysinfo::{Disks, Networks, System};
use std::sync::OnceLock;
use battery::Manager;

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

    let hostname = HOSTNAME
        .get_or_init(|| {
            System::host_name().unwrap_or_else(|| "Unknown device".to_string())
        })
        .clone();

    let os_version =
        System::long_os_version().unwrap_or_else(|| "Unknown version".to_string());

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
    format!(
        "NM Nexus is running on {}.",
        std::env::consts::OS
    )
}

#[tauri::command]
fn get_memory_info() -> MemoryInfo {
    let mut system = System::new();
    system.refresh_memory();

    let total = system.total_memory();
    let used = system.used_memory();
    let available = total.saturating_sub(used);

    let percentage = if total > 0 {
        (used as f64 / total as f64) * 100.0
    } else {
        0.0
    };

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
        cpus.iter()
            .map(|cpu| cpu.cpu_usage())
            .sum::<f32>()
            / logical_cores as f32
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

            let percentage = if total > 0 {
                (used as f64 / total as f64) * 100.0
            } else {
                0.0
            };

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

    let client = match tauri_plugin_http::reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .build()
    {
        Ok(client) => client,
        Err(_) => return "unavailable".to_string(),
    };

    match client
        .get("https://connectivitycheck.gstatic.com/generate_204")
        .send()
        .await
    {
        Ok(response) if response.status().is_success() => {
            "connected".to_string()
        }
        _ => "unavailable".to_string(),
    }
}

#[tauri::command]
fn get_battery_info() -> Result<Vec<BatteryInfo>, String> {
    let manager = Manager::new()
        .map_err(|error| error.to_string())?;

    let batteries = manager
        .batteries()
        .map_err(|error| error.to_string())?;

    let mut results = Vec::new();

    for battery in batteries {
        let battery = battery.map_err(|error| error.to_string())?;

        let state = format!("{:?}", battery.state());

        results.push(BatteryInfo {
            percentage: battery.state_of_charge().value * 100.0,
            is_charging: matches!( 
              battery.state(),
              battery::State::Charging | battery::State::Full
            ),
            state,
            energy: battery.energy().value,
            energy_full: battery.energy_full().value,
            energy_full_design: battery.energy_full_design().value,
            power: battery.energy_rate().value,
        });
    }

    Ok(results)
}


#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            get_system_info,
            get_device_info,
            get_memory_info,
            get_cpu_info,
            get_disk_info,
            get_battery_info,
            get_network_info,
            get_network_status,
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
