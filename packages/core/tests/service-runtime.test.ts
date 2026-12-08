import { describe, it, expect } from "vitest";
import {
  ServiceRuntimeRegistry,
  type ServiceRuntimeAdapter,
} from "../src/service-runtime.js";

describe("ServiceRuntimeRegistry", () => {
  it("registers and retrieves a runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", runtime);

    expect(registry.get("battery-guardian")).toBe(runtime);
  });

  it("returns undefined for an unregistered runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(registry.get("unknown-service")).toBeUndefined();
  });

  it("unregisters a runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", runtime);

    expect(registry.unregister("battery-guardian")).toBe(true);
    expect(registry.get("battery-guardian")).toBeUndefined();
  });

  it("rejects duplicate runtime registration", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", runtime);

    expect(() => registry.register("battery-guardian", runtime)).toThrow(
      'Runtime for service "battery-guardian" is already registered.',
    );
  });

  it("prevents duplicate registrations with different capitalization", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", runtime);

    expect(() => registry.register("BATTERY-GUARDIAN", runtime)).toThrow(
      'Runtime for service "battery-guardian" is already registered.',
    );
  });

  it("rejects an empty name when registering a runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    expect(() => registry.register("", runtime)).toThrow(
      "Service name cannot be empty.",
    );
  });

  it("rejects an empty name when retrieving a runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() => registry.get("")).toThrow("Service name cannot be empty.");
  });

  it("rejects an empty name when unregistering a runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() => registry.unregister("")).toThrow(
      "Service name cannot be empty.",
    );
  });

  it("rejects a whitespace-only service name", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    expect(() => registry.register("   ", runtime)).toThrow(
      "Service name cannot be empty.",
    );
  });

  it("rejects a null runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() =>
      registry.register(
        "battery-guardian",
        null as unknown as ServiceRuntimeAdapter,
      ),
    ).toThrow("Invalid runtime: expected a runtime object.");
  });

  it("rejects a runtime without initialize()", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() =>
      registry.register("battery-guardian", {
        start: async () => {},
        stop: async () => {},
      } as ServiceRuntimeAdapter),
    ).toThrow("Invalid runtime: initialize() method is required.");
  });

  it("rejects a runtime without start()", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() =>
      registry.register("battery-guardian", {
        initialize: async () => {},
        stop: async () => {},
      } as ServiceRuntimeAdapter),
    ).toThrow("Invalid runtime: start() method is required.");
  });

  it("rejects a runtime without stop()", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() =>
      registry.register("battery-guardian", {
        initialize: async () => {},
        start: async () => {},
      } as ServiceRuntimeAdapter),
    ).toThrow("Invalid runtime: stop() method is required.");
  });

  it("rejects a non-string service name during registration", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    expect(() => registry.register(123 as unknown as string, runtime)).toThrow(
      "Service name cannot be empty.",
    );
  });

  it("rejects a non-string service name during retrieval", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(() => registry.get(123 as unknown as string)).toThrow(
      "Service name cannot be empty.",
    );
  });

  it("retrieves a runtime regardless of capitalization", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", runtime);

    expect(registry.get("BATTERY-GUARDIAN")).toBe(runtime);
  });

  it("unregisters a runtime regardless of capitalization", () => {
    const registry = new ServiceRuntimeRegistry();

    const runtime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", runtime);

    expect(registry.unregister("BATTERY-GUARDIAN")).toBe(true);
    expect(registry.get("battery-guardian")).toBeUndefined();
  });

  it("allows a new runtime to be registered after unregistering the previous one", () => {
    const registry = new ServiceRuntimeRegistry();

    const firstRuntime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    const secondRuntime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", firstRuntime);

    registry.unregister("battery-guardian");

    registry.register("battery-guardian", secondRuntime);

    expect(registry.get("battery-guardian")).toBe(secondRuntime);
  });

  it("returns false when unregistering an unknown runtime", () => {
    const registry = new ServiceRuntimeRegistry();

    expect(registry.unregister("unknown-service")).toBe(false);
  });

  it("preserves the original runtime after duplicate registration is rejected", () => {
    const registry = new ServiceRuntimeRegistry();

    const firstRuntime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    const secondRuntime: ServiceRuntimeAdapter = {
      async initialize() {},
      async start() {},
      async stop() {},
    };

    registry.register("battery-guardian", firstRuntime);

    expect(() => {
      registry.register("battery-guardian", secondRuntime);
    }).toThrow('Runtime for service "battery-guardian" is already registered.');

    expect(registry.get("battery-guardian")).toBe(firstRuntime);
  });
});
