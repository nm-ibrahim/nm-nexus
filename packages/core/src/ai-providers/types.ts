export type ProviderType = "cloud" | "local" | "custom";

export type ProviderStatus =
  | "connected"
  | "disconnected"
  | "unavailable"
  | "authentication-required"
  | "rate-limited";

export type ProviderSelectionMode = "manual" | "automatic";

export type ModelCapabilitySource =
  | "provider"
  | "catalogue"
  | "manual"
  | "unknown";

export interface AIModel {
  id: string;
  name: string;
  providerId: string;
  capabilities: string[];
  isAvailable: boolean;
  costPer1kTokens?: number;
  capabilitySource: ModelCapabilitySource;
}

export interface DiscoveredAIModel {
  id: string;
  name: string;
  providerId: string;
}

export interface AIProvider {
  id: string;
  name: string;
  type: ProviderType;
  status: ProviderStatus;
  models: AIModel[];
  baseUrl?: string;
  enabled: boolean;
}

export interface ProviderHealth {
  providerId: string;
  status: ProviderStatus;
  latencyMs?: number;
  lastChecked?: number;
  lastError?: string;
}

export type AIMessageRole = "system" | "user" | "assistant";

export interface AIMessage {
  role: AIMessageRole;
  content: string;
}

export interface AIRequest {
  modelId: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AIResponse {
  providerId: string;
  modelId: string;
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface AIProviderConfig {
  providerId: string;
  credentialRef?: string;
  settings?: Record<string, string | number | boolean>;
}
