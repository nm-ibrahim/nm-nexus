
import { describe, it, expect } from "vitest";
import { ServiceRegistry, type NexusService } from "../src/service-registry.js";

describe("ServiceRegistry", () => {
  it("registers and retrieves a service", () => {
    const registry = new ServiceRegistry();

    registry.register({
      name: "security",
      version: "0.1.0",
    });

    expect(registry.get("security")).toEqual({
      name: "security",
      version: "0.1.0",
    });
  });

  it("checks whether a service exists", () => {
    const registry = new ServiceRegistry();

    registry.register({
      name: "memory",
      version: "0.1.0",
    });

    expect(registry.has("memory")).toBe(true);
    expect(registry.has("unknown")).toBe(false);
  });

  it("lists registered services", () => {
    const registry = new ServiceRegistry();

    registry.register({ name: "security", version: "0.1.0" });
    registry.register({ name: "memory", version: "0.1.0" });

    expect(registry.list()).toHaveLength(2);
  });

  it("prevents duplicate service registration", () => {
    const registry = new ServiceRegistry();

    registry.register({ name: "security", version: "0.1.0" });

    expect(() =>
      registry.register({ name: "security", version: "0.2.0" }),
    ).toThrow('Service "security" is already registered.');
  });

  it("unregisters a service", () => {
    const registry = new ServiceRegistry();

    registry.register({ name: "security", version: "0.1.0" });

    expect(registry.unregister("security")).toBe(true);
    expect(registry.has("security")).toBe(false);
    expect(registry.unregister("unknown")).toBe(false);
  });

  it("rejects an empty service name", () => {
    const registry = new ServiceRegistry();

    expect(() =>
      registry.register({ name: "", version: "0.1.0" }),
    ).toThrow("Service name cannot be empty.");
  });

  it("rejects an empty service version", () => {
    const registry = new ServiceRegistry();

    expect(() =>
      registry.register({ name: "security", version: "" }),
       ).toThrow("Service version cannot be empty.");
  });

  it("prevents duplicate names with different capitalization", () => {
    const registry = new ServiceRegistry();

    registry.register({ name: "Security", version: "0.1.0" });

    expect(registry.has("security")).toBe(true);

    expect(() =>
     registry.register({ name: "security", version: "0.2.0" }),
   ).toThrow('Service "security" is already registered.');
  });

  it("retrieves services regardless of capitalization", () => {
    const registry = new ServiceRegistry();

    registry.register({ name: "Security", version: "0.1.0" });

    expect(registry.get("SECURITY")).toBeDefined();
    expect(registry.has("Security")).toBe(true);
  });

  it("unregisters services regardless of capitalization", () => {
    const registry = new ServiceRegistry();

    registry.register({ name: "Security", version: "0.1.0" });

    expect(registry.unregister("SECURITY")).toBe(true);
    expect(registry.has("security")).toBe(false);
  });

  it("rejects an invalid service object", () => {
    const registry = new ServiceRegistry();

    expect(() =>
      registry.register(null as unknown as NexusService),
    ).toThrow("Invalid service: expected a service object.");
  });
});
