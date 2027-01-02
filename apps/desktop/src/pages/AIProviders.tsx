import { useEffect, useState } from "react";
import { aiProviderService } from "../services/aiProviderService";
import { settingsService } from "../services/settingsService";
import { modelConfigurationService } from "../services/modelConfigurationService";

import type { AIModel, AIProvider, ProviderHealth } from "@nm-nexus/core";

function AIProviders() {
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [health, setHealth] = useState<Record<string, ProviderHealth>>({});
  const [discoveredModels, setDiscoveredModels] = useState<AIModel[]>([]);
  const [modelConfigurations, setModelConfigurations] = useState<
    import("../services/modelConfigurationService").ModelConfiguration[]
  >([]);
  const [discoveryErrors, setDiscoveryErrors] = useState<
    Record<string, string>
  >({});
  const [refreshingDiscovery, setRefreshingDiscovery] = useState(false);
  const [savingModelConfiguration, setSavingModelConfiguration] = useState<
    string | null
  >(null);
  const [selectedCapabilities, setSelectedCapabilities] = useState<
    Record<string, string[]>
  >({});
  const [selectedOverrideEnabled, setSelectedOverrideEnabled] = useState<
    Record<string, boolean>
  >({});
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [apiCredential, setApiCredential] = useState("");
  const [hasCredential, setHasCredential] = useState(false);
  const [savingCredential, setSavingCredential] = useState(false);
  const [preferredProviderId, setPreferredProviderId] = useState<string | null>(
    null,
  );
  const [autoConnectPreferred, setAutoConnectPreferred] = useState(false);
  const [savingProviderPreference, setSavingProviderPreference] =
    useState(false);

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
      loadDiscoveryResults();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load AI providers.",
      );
    } finally {
      setLoading(false);
    }
  }

  function loadDiscoveryResults() {
    const models = aiProviderService.getDiscoveredModels();
    const errors: Record<string, string> = {};

    for (const provider of aiProviderService.getProviders()) {
      const discoveryError = aiProviderService.getModelDiscoveryError(
        provider.id,
      );

      if (discoveryError) {
        errors[provider.id] = discoveryError;
      }
    }

    setDiscoveredModels(models);
    setDiscoveryErrors(errors);
  }

  async function loadModelConfigurations() {
    try {
      const configurations = await modelConfigurationService.getAll();
      setModelConfigurations(configurations);
    } catch (err) {
      console.error("Failed to load model configurations:", err);
    }
  }

  async function handleSetPreferredProvider(providerId: string) {
    try {
      setSavingProviderPreference(true);
      setError("");

      await settingsService.setPreferredAIProvider(providerId);

      setPreferredProviderId(providerId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to save preferred provider.",
      );
    } finally {
      setSavingProviderPreference(false);
    }
  }

  async function handleAutoConnectChange(enabled: boolean) {
    try {
      setSavingProviderPreference(true);
      setError("");

      await settingsService.setAutoConnectPreferredAIProvider(enabled);

      setAutoConnectPreferred(enabled);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update automatic connection setting.",
      );
    } finally {
      setSavingProviderPreference(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        // Wait for the app's preferred provider startup connection.
        await aiProviderService.initializePreferredProvider();

        if (cancelled) return;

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

        setProviders(aiProviderService.getProviders());
        setHealth(healthMap);

        await Promise.all(
          registeredProviders.map(async (provider) => {
            try {
              await aiProviderService.discoverProviderModels(provider.id);
            } catch {
              // Keep initialization running if one provider's discovery fails.
            }
          }),
        );

        if (cancelled) return;

        loadDiscoveryResults();
        await loadModelConfigurations();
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

    async function checkCredential() {
      try {
        const exists =
          await aiProviderService.hasProviderCredential("openai-compatible");

        if (!cancelled) {
          setHasCredential(exists);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to check stored credentials.",
          );
        }
      }
    }

    void checkCredential();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProviderPreferences() {
      try {
        const [providerId, autoConnect] = await Promise.all([
          settingsService.getPreferredAIProvider(),
          settingsService.getAutoConnectPreferredAIProvider(),
        ]);

        if (!cancelled) {
          setPreferredProviderId(providerId);
          setAutoConnectPreferred(autoConnect);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load provider preferences.",
          );
        }
      }
    }

    void loadProviderPreferences();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSaveCredential() {
    try {
      setSavingCredential(true);
      setError("");

      await aiProviderService.saveProviderCredential(
        "openai-compatible",
        apiCredential,
      );

      setApiCredential("");
      setHasCredential(true);

      await loadProviders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save credential.",
      );
    } finally {
      setSavingCredential(false);
    }
  }

  async function handleDeleteCredential() {
    try {
      setError("");

      await aiProviderService.deleteProviderCredential("openai-compatible");

      setHasCredential(false);
      setApiCredential("");

      await loadProviders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete credential.",
      );
    }
  }

  async function handleConnect(providerId: string) {
    try {
      setConnecting(true);
      setError("");

      await aiProviderService.connectProvider(providerId);
      loadDiscoveryResults();
      await loadProviders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect provider.",
      );
    } finally {
      setConnecting(false);
    }
  }

  async function handleRefreshDiscovery(providerId: string) {
    try {
      setRefreshingDiscovery(true);

      await aiProviderService.discoverProviderModels(providerId);
    } catch {
      // The service stores the discovery error for display.
    } finally {
      loadDiscoveryResults();
      setRefreshingDiscovery(false);
    }
  }

  async function handleSaveModelConfiguration(
    providerId: string,
    modelId: string,
  ) {
    const configurationKey = `${providerId}:${modelId}`;

    const existingConfiguration = modelConfigurations.find(
      (item) => item.providerId === providerId && item.modelId === modelId,
    );

    try {
      setSavingModelConfiguration(configurationKey);
      setError("");

      await modelConfigurationService.save({
        providerId,
        modelId,
        capabilities: selectedCapabilities[configurationKey] ?? [],
        costPer1kTokens: existingConfiguration?.costPer1kTokens ?? null,
        overrideEnabled:
          selectedOverrideEnabled[configurationKey] ??
          existingConfiguration?.overrideEnabled ??
          false,
      });

      await aiProviderService.discoverProviderModels(providerId);
      loadDiscoveryResults();
      await loadModelConfigurations();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to save model configuration.",
      );
    } finally {
      setSavingModelConfiguration(null);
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

  const connectedCount = providers.filter(
    (provider) => provider.status === "connected",
  ).length;

  const configurableCapabilities = [
    "text",
    "code",
    "reasoning",
    "creative",
    "research",
  ];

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
          <span>Discovered Models</span>
          <h2>{discoveredModels.length}</h2>
        </div>
      </section>

      {error && <div className="provider-error">{error}</div>}

      <section className="credential-section">
        <div className="section-header">
          <div>
            <h2>OpenAI Credentials</h2>
            <p>
              Manage the API key used to connect your OpenAI-compatible
              provider.
            </p>
          </div>
        </div>

        <div className="credential-form">
          <input
            type="password"
            placeholder="Enter your API key"
            autoComplete="off"
            value={apiCredential}
            onChange={(event) => setApiCredential(event.target.value)}
          />

          <button
            type="button"
            onClick={handleSaveCredential}
            disabled={savingCredential || !apiCredential.trim()}
          >
            {savingCredential ? "Saving..." : "Save Credential"}
          </button>

          {hasCredential && (
            <button type="button" onClick={handleDeleteCredential}>
              Delete Credential
            </button>
          )}

          <p>
            {hasCredential
              ? "A credential is stored securely."
              : "No credential is currently stored."}
          </p>
        </div>
      </section>

      <section className="provider-preferences-section">
        <div className="section-header">
          <div>
            <h2>Provider Preferences</h2>
            <p>Choose which provider NM Nexus should prioritize.</p>
          </div>
        </div>

        <div className="provider-preferences-content">
          <div className="preference-field">
            <label htmlFor="preferred-provider">Preferred Provider</label>

            <select
              id="preferred-provider"
              value={preferredProviderId ?? ""}
              onChange={(event) => {
                if (event.target.value) {
                  void handleSetPreferredProvider(event.target.value);
                }
              }}
              disabled={savingProviderPreference || providers.length === 0}
            >
              <option value="">No preferred provider</option>

              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </select>

            <p>
              The preferred provider is prioritized when NM Nexus selects an AI
              model.
            </p>
          </div>

          <div className="preference-toggle">
            <div>
              <h3>Automatically connect on startup</h3>
              <p>Connect your preferred provider when NM Nexus starts.</p>
            </div>

            <input
              type="checkbox"
              checked={autoConnectPreferred}
              onChange={(event) =>
                void handleAutoConnectChange(event.target.checked)
              }
              disabled={savingProviderPreference || !preferredProviderId}
            />
          </div>
        </div>
      </section>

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
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConnect(provider.id)}
                      disabled={
                        connecting ||
                        (provider.id === "openai-compatible" && !hasCredential)
                      }
                    >
                      {connecting ? "Connecting..." : "Connect"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="models-section">
        <div className="section-header">
          <div>
            <h2>Model Management</h2>
            <p>
              Discover provider models, configure their capabilities, and manage
              their eligibility for automatic model routing.
            </p>
          </div>
        </div>

        {providers
          .filter((provider) => provider.status === "connected")
          .map((provider) => {
            const models = discoveredModels.filter(
              (model) => model.providerId === provider.id,
            );

            return (
              <div className="provider-model-group" key={provider.id}>
                <div className="section-header">
                  <h3>{provider.name}</h3>

                  <button
                    type="button"
                    onClick={() => handleRefreshDiscovery(provider.id)}
                    disabled={refreshingDiscovery}
                  >
                    {refreshingDiscovery ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                {discoveryErrors[provider.id] && (
                  <div className="provider-error">
                    {discoveryErrors[provider.id]}
                  </div>
                )}

                {models.length === 0 ? (
                  <div className="empty-state">
                    <p>No discovered models yet.</p>
                  </div>
                ) : (
                  <div className="model-list">
                    {models.map((model) => {
                      const configuration = modelConfigurations.find(
                        (item) =>
                          item.providerId === model.providerId &&
                          item.modelId === model.id,
                      );

                      const configurationKey = `${model.providerId}:${model.id}`;

                      const capabilities =
                        selectedCapabilities[configurationKey] ??
                        configuration?.capabilities ??
                        [];

                      const overrideEnabled =
                        selectedOverrideEnabled[configurationKey] ??
                        configuration?.overrideEnabled ??
                        false;

                      return (
                        <div
                          className="model-card"
                          key={`${model.providerId}-${model.id}`}
                        >
                          <div className="model-info">
                            <h3>{model.name}</h3>
                            <p>Model ID: {model.id}</p>
                            <p>Provider: {model.providerId}</p>
                            <div className="detected-capabilities">
                              <p>Detected capabilities:</p>

                              {model.capabilities.length > 0 ? (
                                <div className="capability-list">
                                  {model.capabilities.map((capability) => (
                                    <span key={capability}>{capability}</span>
                                  ))}
                                </div>
                              ) : (
                                <p>Capabilities not yet verified.</p>
                              )}

                              <p>
                                Source:{" "}
                                {model.capabilitySource === "provider"
                                  ? "Provider metadata"
                                  : model.capabilitySource === "catalogue"
                                    ? "NM Nexus catalogue"
                                    : model.capabilitySource === "manual"
                                      ? "Manual override"
                                      : "Unknown"}
                              </p>
                            </div>
                          </div>
                          <div className="model-configuration">
                            <label className="manual-override-toggle">
                              <input
                                type="checkbox"
                                checked={overrideEnabled}
                                onChange={(event) => {
                                  setSelectedOverrideEnabled((current) => ({
                                    ...current,
                                    [configurationKey]: event.target.checked,
                                  }));
                                }}
                              />
                              Manual capability override
                            </label>

                            <p>
                              {overrideEnabled
                                ? "Manual override enabled. Your selected capabilities will be used."
                                : "Automatic detection is active. Manual override is disabled."}
                            </p>

                            <p>Configure manual capabilities:</p>

                            <div className="capability-list">
                              {configurableCapabilities.map((capability) => (
                                <label key={capability}>
                                  <input
                                    type="checkbox"
                                    checked={capabilities.includes(capability)}
                                    disabled={!overrideEnabled}
                                    onChange={(event) => {
                                      setSelectedCapabilities((current) => ({
                                        ...current,
                                        [configurationKey]: event.target.checked
                                          ? [...capabilities, capability]
                                          : capabilities.filter(
                                              (item) => item !== capability,
                                            ),
                                      }));
                                    }}
                                  />
                                  {capability}
                                </label>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                handleSaveModelConfiguration(
                                  model.providerId,
                                  model.id,
                                )
                              }
                              disabled={
                                savingModelConfiguration === configurationKey
                              }
                            >
                              {savingModelConfiguration === configurationKey
                                ? "Saving..."
                                : "Save Configuration"}
                            </button>

                            <span
                              className={`model-status ${
                                model.capabilitySource === "unknown"
                                  ? "not-configured"
                                  : "configured"
                              }`}
                            >
                              {model.capabilitySource === "provider"
                                ? "Provider verified"
                                : model.capabilitySource === "catalogue"
                                  ? "Catalogue verified"
                                  : model.capabilitySource === "manual"
                                    ? "Manual override"
                                    : "Unverified capabilities"}
                            </span>

                            <p className="model-status-description">
                              {model.capabilitySource === "manual"
                                ? "Using manually configured capabilities. Automatic detection is overridden."
                                : model.capabilitySource === "provider"
                                  ? "Using capabilities declared by the provider. Routing eligibility also depends on provider health and task requirements."
                                  : model.capabilitySource === "catalogue"
                                    ? "Using capabilities from the trusted NM Nexus catalogue. Routing eligibility also depends on provider health and task requirements."
                                    : "Capabilities have not been verified. This model is excluded from automatic routing until a trusted capability source is available."}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
      </section>
    </div>
  );
}

export default AIProviders;
