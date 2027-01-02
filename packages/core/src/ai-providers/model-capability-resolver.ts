import type {
  AIModel,
  DiscoveredAIModel,
  ModelCapabilitySource,
} from "./types.js";

export interface ManualCapabilityOverride {
  capabilities: string[];
  enabled: boolean;
}

export interface ModelCapabilityResolutionOptions {
  providerCapabilities?: string[];
  catalogueCapabilities?: string[];
  manualOverride?: ManualCapabilityOverride;
}

export class ModelCapabilityResolver {
  resolve(
    discoveredModel: DiscoveredAIModel,
    options: ModelCapabilityResolutionOptions = {},
  ): AIModel {
    let capabilities: string[] = [];
    let capabilitySource: ModelCapabilitySource = "unknown";

    // An explicitly enabled manual override has the highest priority.
    if (options.manualOverride?.enabled) {
      capabilities = options.manualOverride.capabilities;
      capabilitySource = "manual";
    } else if (options.providerCapabilities !== undefined) {
      capabilities = options.providerCapabilities;
      capabilitySource = "provider";
    } else if (options.catalogueCapabilities !== undefined) {
      capabilities = options.catalogueCapabilities;
      capabilitySource = "catalogue";
    }

    return {
      id: discoveredModel.id,
      name: discoveredModel.name,
      providerId: discoveredModel.providerId,
      capabilities: [...new Set(
        capabilities.map((capability) => capability.trim()).filter(Boolean),
      )],
      isAvailable: true,
      capabilitySource,
    };
  }
}