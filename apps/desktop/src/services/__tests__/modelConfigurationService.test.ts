import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockInvoke } = vi.hoisted(() => ({
  mockInvoke: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: mockInvoke,
}));

import { modelConfigurationService } from "../modelConfigurationService";

describe("ModelConfigurationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const configuration = {
    providerId: "openai",
    modelId: "gpt-test",
    capabilities: ["text", "code"],
    costPer1kTokens: 0.01,
    overrideEnabled: true,
  };
  it("saves a model configuration", async () => {
    mockInvoke.mockResolvedValue(undefined);

    await modelConfigurationService.save(configuration);

    expect(mockInvoke).toHaveBeenCalledWith("save_model_configuration", {
      configuration,
    });
  });

  it("retrieves all model configurations", async () => {
    mockInvoke.mockResolvedValue([configuration]);

    const result = await modelConfigurationService.getAll();

    expect(mockInvoke).toHaveBeenCalledWith("get_model_configurations", {
      providerId: null,
    });

    expect(result).toEqual([configuration]);
  });

  it("retrieves configurations for a specific provider", async () => {
    mockInvoke.mockResolvedValue([configuration]);

    const result = await modelConfigurationService.getAll("openai");

    expect(mockInvoke).toHaveBeenCalledWith("get_model_configurations", {
      providerId: "openai",
    });

    expect(result).toEqual([configuration]);
  });

  it("deletes a model configuration", async () => {
    mockInvoke.mockResolvedValue(true);

    const result = await modelConfigurationService.delete("openai", "gpt-test");

    expect(mockInvoke).toHaveBeenCalledWith("delete_model_configuration", {
      providerId: "openai",
      modelId: "gpt-test",
    });

    expect(result).toBe(true);
  });
});
