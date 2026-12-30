import { invoke } from "@tauri-apps/api/core";

export interface ScannedFile {
  path: string;
  name: string;
  extension: string | null;
  size: number;
}

export interface ScanResult {
  root_path: string;
  files: ScannedFile[];
  total_files: number;
  total_size: number;
  file_types: Record<string, number>;
}

export class TauriProjectScanner {
  async scanProject(directoryPath: string): Promise<ScanResult> {
    return invoke<ScanResult>("scan_project_directory", {
      path: directoryPath,
    });
  }

  async readFile(rootPath: string, relativePath: string): Promise<string> {
    return invoke<string>("read_project_file", {
      rootPath,
      relativePath,
    });
  }
}
