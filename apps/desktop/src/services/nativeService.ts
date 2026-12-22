import { invoke } from "@tauri-apps/api/core";

export interface DeviceInfo {
  operating_system: string;
  os_version: string;
  architecture: string;
  hostname: string;
  app_name: string;
  app_version: string;
  environment: string;
}

export interface MemoryInfo {
  total_memory: number;
  used_memory: number;
  available_memory: number;
  usage_percentage: number;
}

class NativeService {
  async getSystemInfo(): Promise<string> {
    return invoke<string>("get_system_info");
  }

  async getDeviceInfo(): Promise<DeviceInfo> {
    return invoke<DeviceInfo>("get_device_info");
  }

  async getMemoryInfo(): Promise<MemoryInfo> {
    return invoke<MemoryInfo>("get_memory_info");
  }

  async getCpuInfo(): Promise<CpuInfo> {
    return invoke<CpuInfo>("get_cpu_info");
  }

  async getDiskInfo(): Promise<DiskInfo[]> {
    return invoke<DiskInfo[]>("get_disk_info");
  }

  async getBatteryInfo(): Promise<BatteryInfo[]> {
    return invoke<BatteryInfo[]>("get_battery_info");
  }

  async getNetworkInfo(): Promise<NetworkInfo[]> {
    return invoke<NetworkInfo[]>("get_network_info");
  }

  async getNetworkStatus(): Promise<NetworkStatus> {
    return invoke<NetworkStatus>("get_network_status");
  }
}

export interface CpuCoreInfo {
  name: string;
  usage_percentage: number;
}

export interface CpuInfo {
  brand: string;
  logical_cores: number;
  usage_percentage: number;
  cores: CpuCoreInfo[];
}

export interface DiskInfo {
  name: string;
  mount_point: string;
  file_system: string;
  total_space: number;
  used_space: number;
  available_space: number;
  usage_percentage: number;
}

export interface NetworkInfo {
  name: string;
  total_received: number;
  total_transmitted: number;
}

export type NetworkStatus = "connected" | "disconnected" | "unavailable";

export interface NetworkSpeed {
  name: string;
  download_speed: number;
  upload_speed: number;
  total_received: number;
  total_transmitted: number;
}

export interface BatteryInfo {
  percentage: number;
  state: string;
  is_charging: boolean;
  energy: number;
  energy_full: number;
  energy_full_design: number;
  power: number;
}
export const nativeService = new NativeService();
