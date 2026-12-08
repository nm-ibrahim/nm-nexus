import { describe, expect, it, vi } from "vitest";
import { CoreServiceManager } from "../src/service-manager.js";
import { ServiceRuntimeAdapter } from "../src/service-runtime.js";

describe("CoreServiceManager", () => {
  it("registers a service in the registry and lifecycle manager", () => {
    const manager = new CoreServiceManager();

    manager.registerService({
      name: "Memory Manager",
      version: "0.1.0",
    });

    expect(manager.getService("Memory Manager")).toEqual({
      name: "memory manager",
      version: "0.1.0",
    });

    expect(manager.getServiceState("Memory Manager")).toBe("registered");
  });

  it("retrieves a service regardless of capitalization", () => {
    const manager = new CoreServiceManager();

    manager.registerService({
      name: "Security Manager",
      version: "1.0.0",
    });

    expect(manager.getService("SECURITY MANAGER")?.version).toBe("1.0.0");
  });

  it("lists all registered services", () => {
    const manager = new CoreServiceManager();

    manager.registerService({ name: "Memory Manager", version: "0.1.0" });
    manager.registerService({ name: "AI Manager", version: "0.2.0" });

    expect(manager.listServices()).toHaveLength(2);
  });

  it("changes a service state through the manager", () => {
    const manager = new CoreServiceManager();

    manager.registerService({
      name: "Memory Manager",
      version: "0.1.0",
    });

    manager.setServiceState("Memory Manager", "initialized");
    manager.setServiceState("Memory Manager", "running");

    expect(manager.getServiceState("Memory Manager")).toBe("running");
  });

  it("rejects invalid state transitions through the manager", () => {
    const manager = new CoreServiceManager();

    manager.registerService({
      name: "Memory Manager",
      version: "0.1.0",
    });

    expect(() =>
      manager.setServiceState("Memory Manager", "running"),
    ).toThrow('Cannot transition service "memory manager" from "registered" to "running".');
  });

  it("unregisters a service from both components", () => {
    const manager = new CoreServiceManager();

    manager.registerService({
      name: "Memory Manager",
      version: "0.1.0",
    });

    expect(manager.unregisterService("Memory Manager")).toBe(true);
    expect(manager.getService("Memory Manager")).toBeUndefined();
    expect(manager.getServiceState("Memory Manager")).toBeUndefined();
  });

  it("returns false when unregistering an unknown service", () => {
    const manager = new CoreServiceManager();

    expect(manager.unregisterService("Unknown Service")).toBe(false);
  });
});

describe("CoreServiceManager Runtime", () => {
  it("initializes a registered service", async () => {
    const manager = new CoreServiceManager();

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");

    expect(runtime.initialize).toHaveBeenCalledOnce();
    expect(manager.getServiceState("test-service")).toBe("initialized");
  });

  it("starts an initialized service", async () => {
    const manager = new CoreServiceManager();

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");
    await manager.startService("test-service");

    expect(runtime.start).toHaveBeenCalledOnce();
    expect(manager.getServiceState("test-service")).toBe("running");
  });

  it("stops a running service", async () => {
    const manager = new CoreServiceManager();

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");
    await manager.startService("test-service");
    await manager.stopService("test-service");

    expect(runtime.stop).toHaveBeenCalledOnce();
    expect(manager.getServiceState("test-service")).toBe("stopped");
  });

  it("marks a service as failed when initialization fails", async () => {
    const manager = new CoreServiceManager();
    const handler = vi.fn();

    manager.eventBus.subscribe("service.failed", handler);

    const runtime = {
      initialize: vi.fn().mockRejectedValue(new Error("Initialization failed")),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    await expect(
      manager.initializeService("test-service"),
    ).rejects.toThrow("Initialization failed");

    expect(manager.getServiceState("test-service")).toBe("failed");

    expect(handler).toHaveBeenCalledOnce();

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "service.failed",
        source: "core.service-manager",
        payload: {
          service: "test-service",
          state: "failed",
          operation: "initialize",
          error: "Initialization failed",
        },
      }),
    );
  });

  it("removes the runtime when a service is unregistered", () => {
    const manager = new CoreServiceManager();

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    expect(manager.unregisterService("test-service")).toBe(true);
    expect(manager.getService("test-service")).toBeUndefined();
    expect(manager.getServiceState("test-service")).toBeUndefined();

    expect(() => manager.registerRuntime("test-service", runtime)).toThrow(
      'Cannot register runtime: service "test-service" is not registered.',
    );
  });

  it("rejects duplicate service registration", () => {
    const manager = new CoreServiceManager();

    const service = {
      name: "test-service",
      version: "1.0.0",
    };

    manager.registerService(service);

    expect(() => manager.registerService(service)).toThrow(
      'Service "test-service" is already registered.',
    );

    expect(manager.listServices()).toHaveLength(1);
  });

  it("rejects a runtime without required methods", () => {
    const manager = new CoreServiceManager();

    manager.registerService({ name: "test-service", version: "1.0.0" });

    expect(() =>
      manager.registerRuntime(
        "test-service",
        {
          initialize: vi.fn().mockResolvedValue(undefined),
          start: vi.fn().mockResolvedValue(undefined),
        } as unknown as ServiceRuntimeAdapter,
      ),
    ).toThrow("Invalid runtime: stop() method is required.");
  });

  it("rejects simultaneous initialization of the same service", async () => {
    const manager = new CoreServiceManager();

    let resolveInitialization!: () => void;

    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });

    const runtime = {
      initialize: vi.fn(() => initialization),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    const firstOperation = manager.initializeService("test-service");

    await expect(
      manager.initializeService("test-service"),
    ).rejects.toThrow(
      'Another operation is already running for service "test-service".',
    );

    resolveInitialization();
    await firstOperation;

    expect(runtime.initialize).toHaveBeenCalledOnce();
    expect(manager.getServiceState("test-service")).toBe("initialized");
  });

  it("prevents unregistering a service while an operation is running", async () => {
    const manager = new CoreServiceManager();

    let resolveInitialization!: () => void;

    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });

    const runtime = {
      initialize: vi.fn(() => initialization),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    const firstOperation = manager.initializeService("test-service");

    expect(() => manager.unregisterService("test-service")).toThrow(
      'Cannot unregister service "test-service" while an operation is running.',
    );

    resolveInitialization();
    await firstOperation;

    expect(manager.unregisterService("test-service")).toBe(true);
  });

  it("publishes an event when a service initializes", async () => {
    const manager = new CoreServiceManager();
    const handler = vi.fn();

    manager.eventBus.subscribe("service.initialized", handler);

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({
      name: "test-service",
      version: "1.0.0",
    });

    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");

    expect(handler).toHaveBeenCalledOnce();

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "service.initialized",
        source: "core.service-manager",
        payload: {
          service: "test-service",
          state: "initialized",
        },
      }),
    );
  });

  it("publishes an event when a service starts", async () => {
    const manager = new CoreServiceManager();
    const handler = vi.fn();

    manager.eventBus.subscribe("service.started", handler);

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({
      name: "test-service",
      version: "1.0.0",
    });

    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");
    await manager.startService("test-service");

    expect(handler).toHaveBeenCalledOnce();

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "service.started",
        source: "core.service-manager",
        payload: {
          service: "test-service",
          state: "running",
        },
      }),
    );
  });

  it("publishes an event when a service stops", async () => {
    const manager = new CoreServiceManager();
    const handler = vi.fn();

    manager.eventBus.subscribe("service.stopped", handler);

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({
      name: "test-service",
      version: "1.0.0",
    });

    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");
    await manager.startService("test-service");
    await manager.stopService("test-service");

    expect(handler).toHaveBeenCalledOnce();

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "service.stopped",
        source: "core.service-manager",
        payload: {
          service: "test-service",
          state: "stopped",
        },
      }),
    );
  });

  it("publishes an event when a service fails to start", async () => {
    const manager = new CoreServiceManager();
    const handler = vi.fn();

    manager.eventBus.subscribe("service.failed", handler);

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockRejectedValue(new Error("Startup failed")),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");

    await expect(
      manager.startService("test-service"),
    ).rejects.toThrow("Startup failed");

    expect(manager.getServiceState("test-service")).toBe("failed");

    expect(handler).toHaveBeenCalledOnce();

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "service.failed",
        source: "core.service-manager",
        payload: {
          service: "test-service",
          state: "failed",
          operation: "start",
          error: "Startup failed",
        },
      }),
    );
  });

  it("publishes an event when a service fails to stop", async () => {
    const manager = new CoreServiceManager();
    const handler = vi.fn();

    manager.eventBus.subscribe("service.failed", handler);

    const runtime = {
      initialize: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockRejectedValue(new Error("Shutdown failed")),
    };

    manager.registerService({ name: "test-service", version: "1.0.0" });
    manager.registerRuntime("test-service", runtime);

    await manager.initializeService("test-service");
    await manager.startService("test-service");

    await expect(
      manager.stopService("test-service"),
    ).rejects.toThrow("Shutdown failed");

    expect(manager.getServiceState("test-service")).toBe("failed");

    expect(handler).toHaveBeenCalledOnce();

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "service.failed",
        source: "core.service-manager",
        payload: {
          service: "test-service",
          state: "failed",
          operation: "stop",
          error: "Shutdown failed",
        },
      }),
    );
  });
});