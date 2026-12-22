
import { describe, it, expect } from "vitest";
import { InMemoryCredentialResolver } from "../src/ai-providers/in-memory-credential-resolver.js";

describe("InMemoryCredentialResolver", () => {
  it("stores and retrieves a credential", async () => {
    const resolver = new InMemoryCredentialResolver();

    resolver.setCredential("openai-api-key", "test-secret");

    await expect(
      resolver.getCredential("openai-api-key"),
    ).resolves.toBe("test-secret");
  });

  it("returns undefined for an unknown credential", async () => {
    const resolver = new InMemoryCredentialResolver();

    await expect(
      resolver.getCredential("unknown"),
    ).resolves.toBeUndefined();
  });

  it("deletes a stored credential", async () => {
    const resolver = new InMemoryCredentialResolver();

    resolver.setCredential("openai-api-key", "test-secret");

    expect(resolver.deleteCredential("openai-api-key")).toBe(true);

    await expect(
      resolver.getCredential("openai-api-key"),
    ).resolves.toBeUndefined();
  });

  it("rejects an empty credential reference", () => {
    const resolver = new InMemoryCredentialResolver();

    expect(() => resolver.setCredential("", "test-secret")).toThrow(
      "Credential reference is required.",
    );
  });

  it("rejects an empty credential value", () => {
    const resolver = new InMemoryCredentialResolver();

    expect(() => resolver.setCredential("openai-api-key", "")).toThrow(
      "Credential value is required.",
    );
  });
});

