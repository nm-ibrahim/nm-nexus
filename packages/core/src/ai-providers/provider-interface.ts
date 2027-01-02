import type {
  AIProvider,
  AIProviderConfig,
  AIRequest,
  AIResponse,
  DiscoveredAIModel,
  ProviderHealth,
} from "./types.js";

export interface AIProviderAdapter {
  readonly provider: AIProvider;

  initialize(config: AIProviderConfig): Promise<void>;

  connect(): Promise<void>;

  disconnect(): Promise<void>;

  generateResponse(request: AIRequest): Promise<AIResponse>;

  checkHealth(): Promise<ProviderHealth>;

  discoverModels?(): Promise<DiscoveredAIModel[]>;
}