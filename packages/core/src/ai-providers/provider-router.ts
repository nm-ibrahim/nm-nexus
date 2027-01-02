import { AIProviderRegistry } from "./provider-registry.js";
import type { AIProviderAdapter } from "./provider-interface.js";
import type { AIModel, ProviderHealth } from "./types.js";

export type AITaskType =
  "general" | "coding" | "reasoning" | "creative" | "research";

export interface ProviderRoutingCriteria {
  taskType: AITaskType;
  requiredCapabilities: string[];
  preferredProviderId?: string;
  maxCost?: number;
  providerHealth?: ProviderHealth[];
}

export interface ProviderRoutingDetails {
  selectionMode: "automatic" | "manual";
  taskType?: AITaskType;
  requiredCapabilities: string[];
  modelCapabilities: string[];
  capabilitySource: AIModel["capabilitySource"];
  providerHealthScore?: number;
}

export interface ProviderRoutingResult {
  adapter: AIProviderAdapter;
  selectedModelId: string;
  reason: string;
  details: ProviderRoutingDetails;
}
const TASK_CAPABILITIES: Record<AITaskType, string[]> = {
  general: ["text"],
  coding: ["text", "code"],
  reasoning: ["text", "reasoning"],
  creative: ["text", "creative"],
  research: ["text", "research"],
};

interface ModelRanking {
  model: AIModel;
  score: number;
  reason: string[];
}

const HEALTH_MAX_AGE_MS = 5 * 60 * 1000;

export class AIProviderRouter {
  constructor(private readonly registry: AIProviderRegistry) {}

  getAvailableProviders(): AIProviderAdapter[] {
    return this.registry
      .getAll()
      .filter(
        (adapter) =>
          adapter.provider.enabled && adapter.provider.status === "connected",
      );
  }

  getAvailableModels(): AIModel[] {
    return this.getAvailableProviders().flatMap((adapter) =>
      adapter.provider.models.filter((model) => model.isAvailable),
    );
  }

  getModelsByCapabilities(requiredCapabilities: string[]): AIModel[] {
    return this.getAvailableModels().filter((model) =>
      requiredCapabilities.every((capability) =>
        model.capabilities.includes(capability),
      ),
    );
  }

  getModelById(modelId: string): AIModel | undefined {
    return this.getAvailableModels().find((model) => model.id === modelId);
  }

  getProviderForModel(modelId: string): AIProviderAdapter | undefined {
    const model = this.getModelById(modelId);

    if (!model) {
      return undefined;
    }

    return this.registry.get(model.providerId);
  }

  routeToModel(modelId: string): ProviderRoutingResult {
    const model = this.getModelById(modelId);

    if (!model) {
      throw new Error(`Model "${modelId}" is not available.`);
    }

    const adapter = this.getProviderForModel(modelId);

    if (!adapter) {
      throw new Error(`Provider for model "${modelId}" was not found.`);
    }

    return {
      adapter,
      selectedModelId: model.id,
      reason: "Model selected manually by the user.",
      details: {
        selectionMode: "manual",
        requiredCapabilities: [],
        modelCapabilities: [...model.capabilities],
        capabilitySource: model.capabilitySource,
      },
    };
  }

  private calculatePerformanceScore(
    providerId: string,
    providerHealth: ProviderHealth[],
  ): number {
    const health = providerHealth.find(
      (record) => record.providerId === providerId,
    );

    if (!health || health.status !== "connected") {
      return 0;
    }

    const now = Date.now();

    if (
      health.lastChecked === undefined ||
      !Number.isFinite(health.lastChecked) ||
      health.lastChecked > now ||
      now - health.lastChecked > HEALTH_MAX_AGE_MS
    ) {
      return 0;
    }

    if (health.latencyMs === undefined) {
      return 50;
    }

    if (health.latencyMs <= 200) {
      return 100;
    }

    if (health.latencyMs <= 500) {
      return 75;
    }

    if (health.latencyMs <= 1000) {
      return 50;
    }

    return 25;
  }

  private rankModels(
    models: AIModel[],
    providerHealth: ProviderHealth[] = [],
  ): ModelRanking[] {
    return models
      .map((model) => {
        const performanceScore = this.calculatePerformanceScore(
          model.providerId,
          providerHealth,
        );

        const reasons: string[] = [];

        if (performanceScore > 0) {
          reasons.push(`Provider performance score: ${performanceScore}.`);
        } else {
          reasons.push("Provider health information is unavailable.");
        }

        return {
          model,
          score: performanceScore,
          reason: reasons,
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  routeAutomatically(criteria: ProviderRoutingCriteria): ProviderRoutingResult {
    const taskCapabilities = TASK_CAPABILITIES[criteria.taskType];

    const requiredCapabilities = [
      ...new Set([...taskCapabilities, ...criteria.requiredCapabilities]),
    ];

    const availableModels = this.getAvailableModels();

    let suitableModels = availableModels.filter((model) =>
      requiredCapabilities.every((capability) =>
        model.capabilities.includes(capability),
      ),
    );

    if (criteria.preferredProviderId) {
      suitableModels = suitableModels.filter(
        (model) => model.providerId === criteria.preferredProviderId,
      );

      if (suitableModels.length === 0) {
        throw new Error(
          `Preferred provider "${criteria.preferredProviderId}" has no available models matching the required capabilities.`,
        );
      }
    } else if (suitableModels.length === 0) {
      throw new Error("No available models match the required capabilities.");
    }

    if (criteria.maxCost !== undefined) {
      suitableModels = suitableModels.filter(
        (model) =>
          model.costPer1kTokens !== undefined &&
          model.costPer1kTokens <= criteria.maxCost!,
      );

      if (suitableModels.length === 0) {
        throw new Error(
          "No suitable models are within the maximum allowed cost.",
        );
      }
    }

    const rankings = this.rankModels(suitableModels, criteria.providerHealth);

    const healthyRankings = rankings.filter((ranking) => ranking.score > 0);

    if (healthyRankings.length === 0) {
      throw new Error(
        "No suitable models have fresh, connected provider health information.",
      );
    }

    const selectedRanking = healthyRankings[0];
    const selectedModel = selectedRanking.model;

    return {
      ...this.routeToModel(selectedModel.id),
      reason: `Highest-ranked model selected based on provider performance score: ${selectedRanking.score}.`,
      details: {
        selectionMode: "automatic",
        taskType: criteria.taskType,
        requiredCapabilities,
        modelCapabilities: [...selectedModel.capabilities],
        capabilitySource: selectedModel.capabilitySource,
        providerHealthScore: selectedRanking.score,
      },
    };
  }
}
