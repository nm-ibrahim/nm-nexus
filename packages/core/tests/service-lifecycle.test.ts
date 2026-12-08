import { describe, expect, it } from "vitest";
import { ServiceLifecycle } from "../src/service-lifecycle.js";

describe("ServiceLifecycle", () => {
  it("registers a service with the registered state", () => {
    const lifecycle = new ServiceLifecycle();

    lifecycle.register("AI Provider Manager");

    expect(lifecycle.getState("AI Provider Manager")).toBe("registered");
  });

  it("retrieves service states regardless of capitalization", () => {
    const lifecycle = new ServiceLifecycle();

    lifecycle.register("Memory Manager");

    expect(lifecycle.getState("memory manager")).toBe("registered");
  });

  it("changes a service from registered to initialized", () => {
    const lifecycle = new ServiceLifecycle();

    lifecycle.register("Memory Manager");
    lifecycle.setState("Memory Manager", "initialized");

    expect(lifecycle.getState("Memory Manager")).toBe("initialized");
  });

  it("changes an initialized service to running", () => {
    const lifecycle = new ServiceLifecycle();

    lifecycle.register("Device Manager");
    lifecycle.setState("Device Manager", "initialized");
    lifecycle.setState("Device Manager", "running");

    expect(lifecycle.getState("Device Manager")).toBe("running");
  });

  it("rejects an invalid state transition", () => {
    const lifecycle = new ServiceLifecycle();

    lifecycle.register("AI Provider Manager");

    expect(() =>
      lifecycle.setState("AI Provider Manager", "running"),
    ).toThrow(
      'Cannot transition service "ai provider manager" from "registered" to "running".',
    );
  });

  it("rejects changes to an unknown service", () => {
    const lifecycle = new ServiceLifecycle();

    expect(() =>
      lifecycle.setState("Unknown Service", "running"),
    ).toThrow('Service "unknown service" is not registered.');
  });

  it("rejects duplicate service registration regardless of capitalization", () => {
    const lifecycle = new ServiceLifecycle();

    lifecycle.register("Security Manager");

    expect(() => lifecycle.register("security manager")).toThrow(
      'Service "security manager" is already registered.',
    );
  });

  it("rejects empty service names", () => {
    const lifecycle = new ServiceLifecycle();

    expect(() => lifecycle.register("   ")).toThrow(
      "Service name cannot be empty.",
    );
  });
});