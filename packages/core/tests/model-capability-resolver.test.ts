import { describe, expect, it } from "vitest";
import { ModelCapabilityResolver } from "../src/ai-providers/model-capability-resolver.js";

describe("ModelCapabilityResolver", () => {
  const resolver = new ModelCapabilityResolver();

  const discoveredModel = {
    id: "test-model",
    name: "Test Model",
    providerId: "test-provider",
  };

  it("uses explicitly enabled manual capabilities first", () => {
    const result = resolver.resolve(discoveredModel, {
      providerCapabilities: ["text"],
      catalogueCapabilities: ["text", "code"],
      manualOverride: {
        capabilities: ["text", "reasoning"],
        enabled: true,
      },
    });

    expect(result.capabilities).toEqual(["text", "reasoning"]);
    expect(result.capabilitySource).toBe("manual");
  });

  it("uses provider capabilities when no manual override is enabled", () => {
    const result = resolver.resolve(discoveredModel, {
      providerCapabilities: ["text", "code"],
      catalogueCapabilities: ["text"],
      manualOverride: {
        capabilities: ["reasoning"],
        enabled: false,
      },
    });

    expect(result.capabilities).toEqual(["text", "code"]);
    expect(result.capabilitySource).toBe("provider");
  });

  it("uses catalogue capabilities when provider metadata is unavailable", () => {
    const result = resolver.resolve(discoveredModel, {
      catalogueCapabilities: ["text", "creative"],
    });

    expect(result.capabilities).toEqual(["text", "creative"]);
    expect(result.capabilitySource).toBe("catalogue");
  });

  it("keeps capabilities empty when their source is unknown", () => {
    const result = resolver.resolve(discoveredModel);

    expect(result.capabilities).toEqual([]);
    expect(result.capabilitySource).toBe("unknown");
    expect(result.isAvailable).toBe(true);
  });

  it("removes duplicate and empty capabilities", () => {
    const result = resolver.resolve(discoveredModel, {
      providerCapabilities: ["text", "code", "text", " ", ""],
    });

    expect(result.capabilities).toEqual(["text", "code"]);
  });

  it("preserves the discovered model identity", () => {
    const result = resolver.resolve(discoveredModel);

    expect(result.id).toBe("test-model");
    expect(result.name).toBe("Test Model");
    expect(result.providerId).toBe("test-provider");
  });
});