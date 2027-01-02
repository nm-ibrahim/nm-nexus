import { invoke } from "@tauri-apps/api/core";

const PREFERRED_AI_PROVIDER_KEY = "preferred_ai_provider";
const AUTO_CONNECT_AI_PROVIDER_KEY = "auto_connect_preferred_ai_provider";

export const settingsService = {
  async getPreferredAIProvider(): Promise<string | null> {
    return invoke<string | null>("get_setting", {
      key: PREFERRED_AI_PROVIDER_KEY,
    });
  },

  async setPreferredAIProvider(providerId: string): Promise<void> {
    await invoke("save_setting", {
      key: PREFERRED_AI_PROVIDER_KEY,
      value: providerId,
    });
  },

  async getAutoConnectPreferredAIProvider(): Promise<boolean> {
    const value = await invoke<string | null>("get_setting", {
      key: AUTO_CONNECT_AI_PROVIDER_KEY,
    });

    return value === "true";
  },

  async setAutoConnectPreferredAIProvider(enabled: boolean): Promise<void> {
    await invoke("save_setting", {
      key: AUTO_CONNECT_AI_PROVIDER_KEY,
      value: String(enabled),
    });
  },
};