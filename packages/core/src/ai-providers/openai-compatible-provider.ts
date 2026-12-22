import type {
  AIProvider,
  AIProviderConfig,
  AIRequest,
  AIResponse,
  ProviderHealth,
} from "./types.js";

import type { AIProviderAdapter } from "./provider-interface.js";
import type { CredentialResolver } from "./credential-resolver.js";

export interface OpenAICompatibleProviderOptions {
  provider: AIProvider;
  baseUrl: string;
  credentialResolver: CredentialResolver;
  credentialRef: string;
  requestTimeoutMs?: number;
}

export class OpenAICompatibleProvider implements AIProviderAdapter {
  readonly provider: AIProvider;

  private readonly requestTimeoutMs: number;
  private readonly baseUrl: string;
  private readonly credentialResolver: CredentialResolver;
  private readonly credentialRef: string;

  private initialized = false;
  private connected = false;

  constructor(options: OpenAICompatibleProviderOptions) {
    this.provider = options.provider;
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.credentialResolver = options.credentialResolver;
    this.credentialRef = options.credentialRef;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 30_000;

    if (!Number.isFinite(this.requestTimeoutMs) || this.requestTimeoutMs <= 0) {
      throw new Error("Request timeout must be a positive number.");
    }
  }

  private async withTimeout<T>(
    operation: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, this.requestTimeoutMs);

    try {
      return await operation(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error("AI provider request timed out.");
      }

      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async initialize(config: AIProviderConfig): Promise<void> {
    if (config.providerId !== this.provider.id) {
      throw new Error("Provider configuration ID does not match.");
    }

    if (!this.baseUrl) {
      throw new Error("Provider base URL is required.");
    }

    if (!this.credentialRef) {
      throw new Error("Credential reference is required.");
    }

    this.initialized = true;
  }

  async connect(): Promise<void> {
    if (!this.initialized) {
      throw new Error("Provider must be initialized before connecting.");
    }

    const credential = await this.credentialResolver.getCredential(
      this.credentialRef,
    );

    if (!credential) {
      throw new Error("Provider credential is missing.");
    }

    this.connected = true;
    this.provider.status = "connected";
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this.provider.status = "disconnected";
  }

  async checkHealth(): Promise<ProviderHealth> {
    const startedAt = Date.now();

    try {
      const credential = await this.credentialResolver.getCredential(
        this.credentialRef,
      );

      if (!credential) {
        this.connected = false;
        this.provider.status = "authentication-required";

        return {
          providerId: this.provider.id,
          status: "authentication-required",
          lastChecked: Date.now(),
          lastError: "Provider credential is missing.",
        };
      }

      const response = await this.withTimeout((signal) =>
        fetch(`${this.baseUrl}/models`, {
          method: "GET",
          headers: { Authorization: `Bearer ${credential}` },
          signal,
        }),
      );

      const latencyMs = Date.now() - startedAt;

      let status: AIProvider["status"];

      if (response.ok) {
        status = "connected";
      } else if (response.status === 401 || response.status === 403) {
        status = "authentication-required";
      } else if (response.status === 429) {
        status = "rate-limited";
      } else {
        status = "unavailable";
      }

      this.provider.status = status;
      this.connected = status === "connected";

      return {
        providerId: this.provider.id,
        status,
        latencyMs,
        lastChecked: Date.now(),
        lastError: response.ok
          ? undefined
          : `Provider returned HTTP ${response.status}.`,
      };
    } catch (error) {
      this.connected = false;
      this.provider.status = "unavailable";

      return {
        providerId: this.provider.id,
        status: "unavailable",
        latencyMs: Date.now() - startedAt,
        lastChecked: Date.now(),
        lastError:
          error instanceof Error &&
          error.message === "AI provider request timed out."
            ? "AI provider request timed out."
            : "Unable to reach the provider.",
      };
    }
  }

  async generateResponse(request: AIRequest): Promise<AIResponse> {
    if (!this.connected) {
      throw new Error("Provider is not connected.");
    }

    let credential: string | undefined;

    try {
      credential = await this.credentialResolver.getCredential(
        this.credentialRef,
      );
    } catch {
      this.connected = false;
      this.provider.status = "unavailable";
      throw new Error("Unable to retrieve provider credentials.");
    }

    if (!credential) {
      this.connected = false;
      this.provider.status = "authentication-required";
      throw new Error("Provider credential is missing.");
    }

    const model = this.provider.models.find(
      (item) => item.id === request.modelId && item.isAvailable,
    );

    if (!model) {
      throw new Error(`Model "${request.modelId}" is unavailable.`);
    }

    let data: {
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
      };
    };

    try {
      data = await this.withTimeout(async (signal) => {
        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${credential}`,
          },
          body: JSON.stringify({
            model: request.modelId,
            messages: request.messages,
            temperature: request.temperature,
            max_tokens: request.maxTokens,
          }),
          signal,
        });

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            this.connected = false;
            this.provider.status = "authentication-required";
            throw new Error("AI provider authentication failed.");
          }

          if (response.status === 429) {
            this.connected = false;
            this.provider.status = "rate-limited";
            throw new Error("AI provider rate limit exceeded.");
          }

          if (response.status >= 500) {
            this.connected = false;
            this.provider.status = "unavailable";
            throw new Error("AI provider service is temporarily unavailable.");
          }

          throw new Error(`AI request failed with HTTP ${response.status}.`);
        }

        try {
          return (await response.json()) as typeof data;
        } catch {
          throw new Error("Provider returned an invalid JSON response.");
        }
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message === "AI provider authentication failed." ||
          error.message === "AI provider rate limit exceeded." ||
          error.message === "AI provider service is temporarily unavailable." ||
          error.message.startsWith("AI request failed with HTTP ") ||
          error.message === "Provider returned an invalid JSON response.")
      ) {
        throw error;
      }

      if (
        error instanceof Error &&
        error.message === "AI provider request timed out."
      ) {
        this.connected = false;
        this.provider.status = "unavailable";
        throw error;
      }

      this.connected = false;
      this.provider.status = "unavailable";
      throw new Error("Unable to reach the AI provider.");
    }

    const content = data.choices?.[0]?.message?.content;

    if (typeof content !== "string" || !content.trim()) {
      throw new Error("Provider returned an empty or invalid response.");
    }

    const inputTokens = data.usage?.prompt_tokens ?? 0;
    const outputTokens = data.usage?.completion_tokens ?? 0;

    if (
      !Number.isSafeInteger(inputTokens) ||
      inputTokens < 0 ||
      !Number.isSafeInteger(outputTokens) ||
      outputTokens < 0
    ) {
      throw new Error("Provider returned invalid token usage data.");
    }

    this.provider.status = "connected";

    return {
      providerId: this.provider.id,
      modelId: request.modelId,
      content,
      usage: {
        inputTokens,
        outputTokens,
      },
    };
  }
}
