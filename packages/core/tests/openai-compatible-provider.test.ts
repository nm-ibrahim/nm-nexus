import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

import { OpenAICompatibleProvider } from "../src/ai-providers/openai-compatible-provider.js";

import type { AIProvider } from "../src/ai-providers/types.js";

import type { OpenAICompatibleProviderOptions } from "../src/ai-providers/openai-compatible-provider.js";

const mockProvider: AIProvider = {
  id: "test-provider",
  name: "Test AI Provider",
  type: "custom",
  status: "disconnected",
  enabled: true,
  baseUrl: "https://api.example.com/v1",
  models: [
    {
      id: "test-model",
      name: "Test Model",
      providerId: "test-provider",
      capabilities: ["text", "coding"],
      capabilitySource: "catalogue",
      isAvailable: true,
    },
  ],
};

const mockCredentialResolver = {
  getCredential: vi.fn().mockResolvedValue("test-secret"),
};

function createProvider(
  options: Partial<
    Pick<OpenAICompatibleProviderOptions, "requestTimeoutMs">
  > = {},
) {
  return new OpenAICompatibleProvider({
    provider: {
      ...mockProvider,
      models: [...mockProvider.models],
    },
    baseUrl: "https://api.example.com/v1/",
    credentialResolver: mockCredentialResolver,
    credentialRef: "test-credential",
    ...options,
  });
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();

  mockCredentialResolver.getCredential.mockReset();
  mockCredentialResolver.getCredential.mockResolvedValue("test-secret");
});

describe("OpenAICompatibleProvider", () => {
  it("initializes with valid configuration", async () => {
    const provider = createProvider();

    await expect(
      provider.initialize({
        providerId: "test-provider",
      }),
    ).resolves.toBeUndefined();
  });

  it("rejects an incorrect provider configuration", async () => {
    const provider = createProvider();

    await expect(
      provider.initialize({
        providerId: "wrong-provider",
      }),
    ).rejects.toThrow("Provider configuration ID does not match.");
  });

  it("connects after initialization and successful health verification", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
      }),
    );

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    expect(provider.provider.status).toBe("connected");
  });

  it("disconnects successfully", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
      }),
    );

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();
    await provider.disconnect();

    expect(provider.provider.status).toBe("disconnected");
  });

  it("rejects connection before initialization", async () => {
    const provider = createProvider();

    await expect(provider.connect()).rejects.toThrow(
      "Provider must be initialized before connecting.",
    );
  });

  it("rejects connection when credentials are missing", async () => {
    mockCredentialResolver.getCredential.mockResolvedValueOnce(undefined);

    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await expect(provider.connect()).rejects.toThrow(
      "Provider credential is missing.",
    );

    expect(provider.provider.status).toBe("authentication-required");
  });

  it("reports healthy status when the API responds successfully", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
      }),
    );

    const health = await provider.checkHealth();

    expect(health.providerId).toBe("test-provider");
    expect(health.status).toBe("connected");
    expect(health.latencyMs).toBeTypeOf("number");
    expect(health.lastChecked).toBeTypeOf("number");
  });

  it("reports unavailable when a health check times out", async () => {
    const provider = createProvider({
      requestTimeoutMs: 50,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        }),
    );

    const health = await provider.checkHealth();

    expect(health.status).toBe("unavailable");
    expect(health.lastError).toBe("AI provider request timed out.");
    expect(provider.provider.status).toBe("unavailable");
  });

  it("prevents AI generation after a failed health check", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
        }),
    );

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    const health = await provider.checkHealth();

    expect(health.status).toBe("unavailable");
    expect(provider.provider.status).toBe("unavailable");

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider is not connected.");
  });

  it("reports authentication-required when credentials are missing", async () => {
    mockCredentialResolver.getCredential.mockResolvedValueOnce(undefined);

    const provider = createProvider();

    const health = await provider.checkHealth();

    expect(health.status).toBe("authentication-required");
    expect(health.lastError).toBe("Provider credential is missing.");
  });

  it("detects invalid credentials during health checks", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      }),
    );

    const health = await provider.checkHealth();

    expect(health.status).toBe("authentication-required");
  });

  it("detects rate limiting during health checks", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
      }),
    );

    const health = await provider.checkHealth();

    expect(health.status).toBe("rate-limited");
  });

  it("detects unavailable providers during network failures", async () => {
    const provider = createProvider();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network error")),
    );

    const health = await provider.checkHealth();

    expect(health.status).toBe("unavailable");
  });

  it("generates an AI response successfully", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: "Hello from the AI provider!",
              },
            },
          ],
          usage: {
            prompt_tokens: 12,
            completion_tokens: 18,
          },
        }),
      }),
    );

    const response = await provider.generateResponse({
      modelId: "test-model",
      messages: [
        {
          role: "user",
          content: "Hello NM Nexus",
        },
      ],
    });

    expect(response.providerId).toBe("test-provider");
    expect(response.modelId).toBe("test-model");
    expect(response.content).toBe("Hello from the AI provider!");

    expect(response.usage).toEqual({
      inputTokens: 12,
      outputTokens: 18,
    });
  });

  it("cancels an active request without marking the provider unavailable", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    const mockFetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        }),
    );

    vi.stubGlobal("fetch", mockFetch);

    const controller = new AbortController();

    const responsePromise = provider.generateResponse({
      modelId: "test-model",
      messages: [{ role: "user", content: "Hello" }],
      signal: controller.signal,
    });

    await vi.waitFor(() => {
      expect(mockFetch).toHaveBeenCalledOnce();
    });

    controller.abort();

    await expect(responsePromise).rejects.toMatchObject({
      name: "AbortError",
    });

    expect(provider.provider.status).toBe("connected");
  });

  it("rejects response generation when disconnected", async () => {
    const provider = createProvider();

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider is not connected.");
  });

  it("rejects requests for unavailable models", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    await expect(
      provider.generateResponse({
        modelId: "unknown-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow('Model "unknown-model" is unavailable.');
  });

  it("sends the correct request to the AI API", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: "Response received.",
            },
          },
        ],
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    await provider.generateResponse({
      modelId: "test-model",
      messages: [
        {
          role: "user",
          content: "Explain React hooks.",
        },
      ],
      temperature: 0.7,
      maxTokens: 500,
    });

    expect(mockFetch).toHaveBeenCalledOnce();

    const [url, options] = mockFetch.mock.calls[0];

    expect(url).toBe("https://api.example.com/v1/chat/completions");

    expect(options.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer test-secret",
    });

    expect(JSON.parse(options.body)).toEqual({
      model: "test-model",
      messages: [
        {
          role: "user",
          content: "Explain React hooks.",
        },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });
  });

  it("handles authentication errors during AI requests", async () => {
    const provider = createProvider();

    await provider.initialize({ providerId: "test-provider" });
    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("AI provider authentication failed.");

    expect(provider.provider.status).toBe("authentication-required");
  });

  it("handles rate limits during AI requests", async () => {
    const provider = createProvider();

    await provider.initialize({ providerId: "test-provider" });
    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("AI provider rate limit exceeded.");

    expect(provider.provider.status).toBe("rate-limited");
  });

  it("handles server errors during AI requests", async () => {
    const provider = createProvider();

    await provider.initialize({ providerId: "test-provider" });
    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("AI provider service is temporarily unavailable.");

    expect(provider.provider.status).toBe("unavailable");
  });

  it("rejects invalid JSON responses", async () => {
    const provider = createProvider();

    await provider.initialize({ providerId: "test-provider" });
    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error("Invalid JSON");
        },
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider returned an invalid JSON response.");
  });

  it("rejects malformed AI response structures", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: "unexpected",
        }),
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider returned an empty or invalid response.");
  });

  it("rejects empty AI responses", async () => {
    const provider = createProvider();

    await provider.initialize({ providerId: "test-provider" });
    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: "",
              },
            },
          ],
        }),
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider returned an empty or invalid response.");
  });

  it("rejects invalid token usage data", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: "Valid AI response.",
              },
            },
          ],
          usage: {
            prompt_tokens: -5,
            completion_tokens: 10,
          },
        }),
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider returned invalid token usage data.");
  });

  it("rejects non-integer token usage data", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: "Valid AI response.",
              },
            },
          ],
          usage: {
            prompt_tokens: 12.5,
            completion_tokens: 10,
          },
        }),
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Provider returned invalid token usage data.");
  });

  it("times out when AI generation takes too long", async () => {
    const provider = createProvider({
      requestTimeoutMs: 50,
    });

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("AI provider request timed out.");

    expect(provider.provider.status).toBe("unavailable");
  });

  it("marks the provider unavailable when network requests fail", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network error")),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Unable to reach the AI provider.");

    expect(provider.provider.status).toBe("unavailable");
  });

  it("times out when the AI response body takes too long", async () => {
    const provider = createProvider({
      requestTimeoutMs: 50,
    });

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const signal = init?.signal;

        return {
          ok: true,
          status: 200,
          json: () =>
            new Promise((_resolve, reject) => {
              if (signal?.aborted) {
                reject(new DOMException("Aborted", "AbortError"));
                return;
              }

              signal?.addEventListener(
                "abort",
                () => {
                  reject(new DOMException("Aborted", "AbortError"));
                },
                { once: true },
              );
            }),
        };
      }),
    );

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("AI provider request timed out.");

    expect(provider.provider.status).toBe("unavailable");
  });

  it("marks the provider unavailable when credential retrieval fails during AI generation", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    const getCredentialSpy = vi
      .spyOn(provider["credentialResolver"], "getCredential")
      .mockRejectedValueOnce(new Error("Credential storage failure"));

    await expect(
      provider.generateResponse({
        modelId: "test-model",
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).rejects.toThrow("Unable to retrieve provider credentials.");

    expect(provider.provider.status).toBe("unavailable");

    getCredentialSpy.mockRestore();
  });

  it("discovers models returned by the provider API", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ id: "model-alpha" }, { id: "model-beta" }],
        }),
      }),
    );

    const models = await provider.discoverModels();

    expect(models).toEqual([
      {
        id: "model-alpha",
        name: "model-alpha",
        providerId: "test-provider",
      },
      {
        id: "model-beta",
        name: "model-beta",
        providerId: "test-provider",
      },
    ]);
  });

  it("removes duplicate models during discovery", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { id: "model-alpha" },
            { id: "model-alpha" },
            { id: "model-beta" },
          ],
        }),
      }),
    );

    const models = await provider.discoverModels();

    expect(models.map((model) => model.id)).toEqual([
      "model-alpha",
      "model-beta",
    ]);
  });

  it("rejects invalid model catalogue responses", async () => {
    const provider = createProvider();

    await provider.initialize({
      providerId: "test-provider",
    });

    await provider.connect();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          models: [{ id: "model-alpha" }],
        }),
      }),
    );

    await expect(provider.discoverModels()).rejects.toThrow(
      "Provider returned an invalid model catalogue.",
    );
  });

  it("rejects model discovery when the provider is disconnected", async () => {
    const provider = createProvider();

    await expect(provider.discoverModels()).rejects.toThrow(
      "Provider is not connected.",
    );
  });
});
