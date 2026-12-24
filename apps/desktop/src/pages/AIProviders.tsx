import { useEffect, useState } from "react";
import { projectManager } from "../services/projectService";
import { aiProviderService } from "../services/aiProviderService";

import type {
  AIMessage,
  AIProvider,
  ProjectEntry,
  ProviderHealth,
} from "@nm-nexus/core";

function AIProviders() {
  const [testMessage, setTestMessage] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [conversation, setConversation] = useState<AIMessage[]>([]);
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [sending, setSending] = useState(false);

  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [health, setHealth] = useState<Record<string, ProviderHealth>>({});
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");

  async function loadProviders() {
    try {
      setError("");

      const registeredProviders = aiProviderService.getProviders();

      const healthResults = await Promise.all(
        registeredProviders.map(async (provider) => {
          try {
            const result = await aiProviderService.checkProviderHealth(
              provider.id,
            );

            return [provider.id, result] as const;
          } catch {
            return [provider.id, undefined] as const;
          }
        }),
      );

      const healthMap: Record<string, ProviderHealth> = {};

      healthResults.forEach(([providerId, result]) => {
        if (result) {
          healthMap[providerId] = result;
        }
      });

      setProviders(registeredProviders);
      setHealth(healthMap);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load AI providers.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const registeredProviders = aiProviderService.getProviders();

        const healthResults = await Promise.all(
          registeredProviders.map(async (provider) => {
            try {
              const result = await aiProviderService.checkProviderHealth(
                provider.id,
              );

              return [provider.id, result] as const;
            } catch {
              return [provider.id, undefined] as const;
            }
          }),
        );

        if (cancelled) return;

        const healthMap: Record<string, ProviderHealth> = {};

        healthResults.forEach(([providerId, result]) => {
          if (result) {
            healthMap[providerId] = result;
          }
        });

        setProviders(registeredProviders);
        setHealth(healthMap);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load AI providers.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProjects() {
      try {
        const savedProjects = await projectManager.getAll();

        if (!cancelled) {
          setProjects(savedProjects);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load projects.",
          );
        }
      }
    }

    void loadProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleConnect() {
    try {
      setConnecting(true);
      setError("");

      await aiProviderService.connectMockProvider();
      await loadProviders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect provider.",
      );
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect(providerId: string) {
    try {
      setError("");

      await aiProviderService.disconnectProvider(providerId);
      await loadProviders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to disconnect provider.",
      );
    }
  }

  async function handleSendMessage() {
    const message = testMessage.trim();

    if (!message) {
      setError("Please enter a message.");
      return;
    }

    const selectedModel = availableModels.find(
      (model) => model.id === selectedModelId,
    );

    if (!selectedModel) {
      setError("Please select an AI model.");
      return;
    }

    const selectedProvider = providers.find(
      (provider) => provider.id === selectedModel.providerId,
    );

    if (!selectedProvider || selectedProvider.status !== "connected") {
      setError("Please connect the selected provider first.");
      return;
    }

    try {
      setSending(true);
      setError("");

      const updatedConversation: AIMessage[] = [
        ...conversation,
        {
          role: "user",
          content: message,
        },
      ];

      setConversation(updatedConversation);

      const response = await aiProviderService.generateResponse(
        selectedProvider.id,
        {
          modelId: selectedModel.id,
          messages: updatedConversation,
        },
        selectedProjectId || undefined,
      );

      setConversation([
        ...updatedConversation,
        {
          role: "assistant",
          content: response.content,
        },
      ]);

      setTestMessage("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate AI response.",
      );
    } finally {
      setSending(false);
    }
  }

  const connectedCount = providers.filter(
    (provider) => provider.status === "connected",
  ).length;

  const availableModels = providers.flatMap((provider) =>
    provider.models.filter((model) => model.isAvailable),
  );

  return (
    <div className="page ai-providers-page">
      <div className="page-header">
        <div>
          <h1>AI Provider Manager</h1>
          <p>Manage AI providers, monitor availability, and select models.</p>
        </div>
      </div>

      <section className="provider-overview">
        <div className="overview-card">
          <span>Total Providers</span>
          <h2>{providers.length}</h2>
        </div>

        <div className="overview-card">
          <span>Connected</span>
          <h2>{connectedCount}</h2>
        </div>

        <div className="overview-card">
          <span>Available Models</span>
          <h2>{availableModels.length}</h2>
        </div>
      </section>

      {error && <div className="provider-error">{error}</div>}

      <section className="providers-section">
        <div className="section-header">
          <div>
            <h2>Registered Providers</h2>
            <p>Manage your AI service connections.</p>
          </div>

          <button type="button" disabled>
            + Add Provider
          </button>
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Loading providers...</p>
          </div>
        ) : providers.length === 0 ? (
          <div className="empty-state">
            <h3>No providers registered</h3>
            <p>Your AI providers will appear here when they are configured.</p>
          </div>
        ) : (
          <div className="provider-list">
            {providers.map((provider) => (
              <div className="provider-card" key={provider.id}>
                <div className="provider-card-info">
                  <h3>{provider.name}</h3>

                  <p>
                    {provider.type} provider · {provider.models.length} model(s)
                  </p>

                  <span className={`provider-status ${provider.status}`}>
                    {provider.status.replaceAll("-", " ")}
                  </span>

                  {health[provider.id]?.latencyMs !== undefined && (
                    <p>Response latency: {health[provider.id].latencyMs} ms</p>
                  )}
                </div>

                <div className="provider-actions">
                  {provider.status === "connected" ? (
                    <button
                      type="button"
                      className="disconnect-button"
                      onClick={() => handleDisconnect(provider.id)}
                    >
                      Disconnect
                    </button>
                  ) : provider.id === "mock-provider" ? (
                    <button
                      type="button"
                      onClick={handleConnect}
                      disabled={connecting}
                    >
                      {connecting ? "Connecting..." : "Connect"}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="ai-testing-section">
        <h2>Test AI Response</h2>
        <p>Send a message to an available AI model.</p>

        <div className="ai-testing-form">
          <select
            value={selectedModelId}
            onChange={(event) => setSelectedModelId(event.target.value)}
          >
            <option value="">Select an AI model</option>

            {availableModels.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name}
              </option>
            ))}
          </select>

          <select
            value={selectedProjectId}
            onChange={(event) => {
              setSelectedProjectId(event.target.value);
            }}
          >
            <option value="">No project selected</option>

            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>

          {conversation.length > 0 && (
            <div className="conversation-history">
              <h3>Conversation</h3>

              <div className="conversation-messages">
                {conversation.map((message, index) => (
                  <div
                    className={`conversation-message ${message.role}`}
                    key={`${index}-${message.role}`}
                  >
                    <span>{message.role === "user" ? "You" : "NM Nexus"}</span>

                    <p>{message.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <textarea
            placeholder="Enter your message..."
            rows={4}
            value={testMessage}
            onChange={(event) => setTestMessage(event.target.value)}
          />

          <button type="button" onClick={handleSendMessage} disabled={sending}>
            {sending ? "Generating..." : "Send Message"}
          </button>
        </div>
      </section>

      <section className="models-section">
        <h2>Available Models</h2>
        <p>Models from your registered providers.</p>

        {availableModels.length === 0 ? (
          <div className="empty-state">
            <p>No available models yet.</p>
          </div>
        ) : (
          <div className="model-list">
            {availableModels.map((model) => (
              <div className="model-card" key={model.id}>
                <h3>{model.name}</h3>
                <p>Provider: {model.providerId}</p>
                <p>Capabilities: {model.capabilities.join(", ")}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default AIProviders;
