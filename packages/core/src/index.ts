export const NM_CORE_VERSION = "0.1.0";

export { ServiceRegistry } from "./service-registry.js";
export type { NexusService } from "./service-registry.js";

export function getCoreStatus(): string {
  return "NM Nexus Core is initialized.";
}

export { ServiceLifecycle } from "./service-lifecycle.js";
export type { ServiceState } from "./service-lifecycle.js";

export { CoreServiceManager } from "./service-manager.js";

export { ServiceRuntimeRegistry } from "./service-runtime.js";
export type { ServiceRuntimeAdapter } from "./service-runtime.js";

export { EventBus } from "./event-bus.js";
export type { NexusEvent, NexusEventHandler } from "./event-bus.js";

// AI Provider System
export { AIProviderRegistry } from "./ai-providers/provider-registry.js";

export { AIProviderManager } from "./ai-providers/provider-manager.js";

export { AIProviderRouter } from "./ai-providers/provider-router.js";

export { AIExecutionService } from "./ai-providers/ai-execution-service.js";

export { MockAIProvider } from "./ai-providers/mock-provider.js";

export type { AIProviderAdapter } from "./ai-providers/provider-interface.js";

export { OpenAICompatibleProvider } from "./ai-providers/openai-compatible-provider.js";

export type { OpenAICompatibleProviderOptions } from "./ai-providers/openai-compatible-provider.js";

export type {
  AIProvider,
  AIModel,
  ModelCapabilitySource,
  DiscoveredAIModel,
  AIRequest,
  AIResponse,
  AIMessage,
  AIMessageRole,
  AIProviderConfig,
  ProviderHealth,
  ProviderStatus,
  ProviderType,
  ProviderSelectionMode,
} from "./ai-providers/types.js";

export type {
  AITaskType,
  ProviderRoutingCriteria,
  ProviderRoutingResult,
} from "./ai-providers/provider-router.js";

export type {
  AIExecutionRequest,
  AIExecutionResult,
} from "./ai-providers/ai-execution-service.js";

export { AIProviderHealthMonitor } from "./ai-providers/provider-health.js";
export type { CredentialResolver } from "./ai-providers/credential-resolver.js";
export { InMemoryCredentialResolver } from "./ai-providers/in-memory-credential-resolver.js";
export * from "./ai-providers/model-capability-resolver.js";

// Memory Management System
export * from "./memory/memory-types.js";
export * from "./memory/memory-store.js";
export * from "./memory/memory-manager.js";
export * from "./memory/in-memory-memory-store.js";
export * from "./memory/memory-context-builder.js";

// Project Management System
export * from "./projects/project-types.js";
export * from "./projects/project-store.js";
export * from "./projects/in-memory-project-store.js";
export * from "./projects/project-manager.js";

// Knowledge System
export * from "./knowledge/knowledge-types.js";
export * from "./knowledge/knowledge-store.js";
export * from "./knowledge/in-memory-knowledge-store.js";
export * from "./knowledge/knowledge-manager.js";
export * from "./knowledge/knowledge-indexer.js";
export * from "./knowledge/knowledge-retriever.js";
export * from "./knowledge/knowledge-context-builder.js";
