import { invoke } from "@tauri-apps/api/core";

export interface ModelConfiguration {
  providerId: string;
  modelId: string;
  capabilities: string[];
  costPer1kTokens: number | null;
  overrideEnabled: boolean;
}

export const modelConfigurationService = {
  async save(configuration: ModelConfiguration): Promise<void> {
    await invoke("save_model_configuration", {
      configuration,
    });
  },

  async getAll(providerId?: string): Promise<ModelConfiguration[]> {
    return invoke<ModelConfiguration[]>("get_model_configurations", {
      providerId: providerId ?? null,
    });
  },

  async delete(providerId: string, modelId: string): Promise<boolean> {
    return invoke<boolean>("delete_model_configuration", {
      providerId,
      modelId,
    });
  },
};