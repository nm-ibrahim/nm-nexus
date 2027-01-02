import { AIProviderManager } from "./provider-manager.js";
import { AIProviderRouter } from "./provider-router.js";
import { AIProviderHealthMonitor } from "./provider-health.js";
import type { AIRequest, AIResponse } from "./types.js";
import type {
  AITaskType,
  ProviderRoutingCriteria,
  ProviderRoutingDetails,
} from "./provider-router.js";

import type { MemoryManager } from "../memory/memory-manager.js";
import { MemoryContextBuilder } from "../memory/memory-context-builder.js";

import type { KnowledgeManager } from "../knowledge/knowledge-manager.js";
import { KnowledgeRetriever } from "../knowledge/knowledge-retriever.js";
import { KnowledgeContextBuilder } from "../knowledge/knowledge-context-builder.js";

export interface AIExecutionRequest {
  taskType: AITaskType;
  projectId?: string;
  messages: AIRequest["messages"];
  requiredCapabilities?: string[];
  preferredProviderId?: string;
  maxCost?: number;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AIExecutionResult {
  response: AIResponse;
  selectedProviderId: string;
  selectedModelId: string;
  routingReason: string;
  routingDetails: ProviderRoutingDetails;
}

export class AIExecutionService {
  private readonly memoryContextBuilder = new MemoryContextBuilder();
  private readonly knowledgeContextBuilder = new KnowledgeContextBuilder();
  private readonly knowledgeRetriever?: KnowledgeRetriever;

  constructor(
    private readonly router: AIProviderRouter,
    private readonly manager: AIProviderManager,
    private readonly healthMonitor: AIProviderHealthMonitor,
    private readonly memoryManager?: MemoryManager,
    private readonly knowledgeManager?: KnowledgeManager,
  ) {
    this.knowledgeRetriever = knowledgeManager
      ? new KnowledgeRetriever(knowledgeManager)
      : undefined;
  }

  async execute(request: AIExecutionRequest): Promise<AIExecutionResult> {
    const providerHealth = await this.healthMonitor.checkAllProvidersHealth();

    const criteria: ProviderRoutingCriteria = {
      taskType: request.taskType,
      requiredCapabilities: request.requiredCapabilities ?? [],
      preferredProviderId: request.preferredProviderId,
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

    const builtKnowledgeContext =
      this.knowledgeRetriever && request.projectId && latestUserMessage
        ? this.knowledgeContextBuilder.build(
            (
              await this.knowledgeRetriever.retrieve(
                request.projectId,
                latestUserMessage.content,
              )
            ).chunks,
          )
        : null;

    const systemMessages: AIRequest["messages"] = [];

    if (builtMemoryContext) {
      systemMessages.push({
        role: "system",
        content: builtMemoryContext.content,
      });
    }

    if (builtKnowledgeContext) {
      systemMessages.push({
        role: "system",
        content: builtKnowledgeContext.content,
      });
    }

    const aiRequest: AIRequest = {
      modelId: routing.selectedModelId,
      messages: [...systemMessages, ...request.messages],
      temperature: request.temperature,
      maxTokens: request.maxTokens,
      signal: request.signal,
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
      routingDetails: routing.details,
    };
  }
}
