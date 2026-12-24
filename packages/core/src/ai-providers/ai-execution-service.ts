import { AIProviderManager } from "./provider-manager.js";
import { AIProviderRouter } from "./provider-router.js";
import { AIProviderHealthMonitor } from "./provider-health.js";
import type { AIRequest, AIResponse } from "./types.js";
import type { AITaskType, ProviderRoutingCriteria } from "./provider-router.js";
import type { MemoryManager } from "../memory/memory-manager.js";
import { MemoryContextBuilder } from "../memory/memory-context-builder.js";

export interface AIExecutionRequest {
  taskType: AITaskType;
  projectId?: string;
  messages: AIRequest["messages"];
  requiredCapabilities?: string[];
  preferredProviderId?: string;
  preferredModelId?: string;
  maxCost?: number;
  temperature?: number;
  maxTokens?: number;
}

export interface AIExecutionResult {
  response: AIResponse;
  selectedProviderId: string;
  selectedModelId: string;
  routingReason: string;
}

export class AIExecutionService {
  private readonly memoryContextBuilder = new MemoryContextBuilder();
  constructor(
    private readonly router: AIProviderRouter,
    private readonly manager: AIProviderManager,
    private readonly healthMonitor: AIProviderHealthMonitor,
    private readonly memoryManager?: MemoryManager,
  ) {}

  async execute(request: AIExecutionRequest): Promise<AIExecutionResult> {
    const providerHealth = await this.healthMonitor.checkAllProvidersHealth();

    const criteria: ProviderRoutingCriteria = {
      taskType: request.taskType,
      requiredCapabilities: request.requiredCapabilities ?? [],
      preferredProviderId: request.preferredProviderId,
      preferredModelId: request.preferredModelId,
      maxCost: request.maxCost,
      providerHealth,
    };

    const routing = this.router.routeAutomatically(criteria);

    const latestUserMessage = [...request.messages]
      .reverse()
      .find((message) => message.role === "user");

    const approvedMemories =
      this.memoryManager && latestUserMessage
        ? await this.memoryManager.searchRelevantMemories(
            latestUserMessage.content,
            request.projectId,
          )
        : [];

    const builtMemoryContext =
      this.memoryContextBuilder.build(approvedMemories);

    const memoryContext = builtMemoryContext
      ? {
          role: "system" as const,
          content: builtMemoryContext.content,
        }
      : null;

    const aiRequest: AIRequest = {
      modelId: routing.selectedModelId,
      messages: memoryContext
        ? [memoryContext, ...request.messages]
        : request.messages,
      temperature: request.temperature,
      maxTokens: request.maxTokens,
    };

    const response = await this.manager.generateResponse(
      routing.adapter.provider.id,
      aiRequest,
    );

    return {
      response,
      selectedProviderId: routing.adapter.provider.id,
      selectedModelId: routing.selectedModelId,
      routingReason: routing.reason,
    };
  }
}
