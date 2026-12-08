import { ServiceRegistry, type NexusService } from "./service-registry.js";
import {
  ServiceLifecycle,
  type ServiceState,
} from "./service-lifecycle.js";
import {
  ServiceRuntimeRegistry,
  type ServiceRuntimeAdapter,
} from "./service-runtime.js";
import { EventBus } from "./event-bus.js";

export class CoreServiceManager {
  public readonly eventBus = new EventBus();
  private registry = new ServiceRegistry();
  private lifecycle = new ServiceLifecycle();
  private runtimes = new ServiceRuntimeRegistry();
  private activeOperations = new Set<string>();

  private async runOperation<T>(
    name: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    const normalizedName = name.trim().toLowerCase();

    if (this.activeOperations.has(normalizedName)) {
      throw new Error(
        `Another operation is already running for service "${normalizedName}".`,
      );
    }

    this.activeOperations.add(normalizedName);

    try {
      return await operation();
    } finally {
      this.activeOperations.delete(normalizedName);
    }
  }

  registerService(service: NexusService): void {
    this.registry.register(service);

    try {
      this.lifecycle.register(service.name);
    } catch (error) {
      this.registry.unregister(service.name);
      throw error;
    }
  }

  registerRuntime(
    name: string,
    runtime: ServiceRuntimeAdapter,
  ): void {
    if (!this.registry.has(name)) {
      throw new Error(`Cannot register runtime: service "${name}" is not registered.`);
    }

    this.runtimes.register(name, runtime);
  }

  async initializeService(name: string): Promise<void> {
    await this.runOperation(name, async () => {
      const runtime = this.runtimes.get(name);

      if (!runtime) {
        throw new Error(`Runtime for service "${name}" is not registered.`);
      }

      const currentState = this.lifecycle.getState(name);

      if (
        currentState !== "registered" &&
        currentState !== "stopped" &&
        currentState !== "failed"
      ) {
        throw new Error(
          `Cannot initialize service "${name}" from state "${currentState}".`,
        );
      }

      try {
        await runtime.initialize();
      } catch (error) {
        if (currentState !== "failed") {
          this.lifecycle.setState(name, "failed");
        }

        this.eventBus.publish({
          type: "service.failed",
          source: "core.service-manager",
          timestamp: Date.now(),
          payload: {
            service: name.trim().toLowerCase(),
            state: "failed",
            operation: "initialize",
            error:
              error instanceof Error
                ? error.message
                : String(error),
          },
        });

        throw error;
      }

      this.lifecycle.setState(name, "initialized");

      this.eventBus.publish({
        type: "service.initialized",
        source: "core.service-manager",
        timestamp: Date.now(),
        payload: {
          service: name.trim().toLowerCase(),
          state: "initialized",
        },
      });
    });
  }

  async startService(name: string): Promise<void> {
    await this.runOperation(name, async () => {
      const runtime = this.runtimes.get(name);

      if (!runtime) {
        throw new Error(`Runtime for service "${name}" is not registered.`);
      }

      const currentState = this.lifecycle.getState(name);

      if (currentState !== "initialized") {
        throw new Error(
          `Cannot start service "${name}" from state "${currentState}".`,
        );
      }

      try {
        await runtime.start();
      } catch (error) {
        this.lifecycle.setState(name, "failed");

        this.eventBus.publish({
          type: "service.failed",
          source: "core.service-manager",
          timestamp: Date.now(),
          payload: {
            service: name.trim().toLowerCase(),
            state: "failed",
            operation: "start",
            error:
              error instanceof Error
                ? error.message
                : String(error),
          },
        });

        throw error;
      }

      this.lifecycle.setState(name, "running");

      this.eventBus.publish({
        type: "service.started",
        source: "core.service-manager",
        timestamp: Date.now(),
        payload: {
          service: name.trim().toLowerCase(),
          state: "running",
        },
      });
    });
  }

  async stopService(name: string): Promise<void> {
    await this.runOperation(name, async () => {
      const runtime = this.runtimes.get(name);

      if (!runtime) {
        throw new Error(`Runtime for service "${name}" is not registered.`);
      }

      const currentState = this.lifecycle.getState(name);

      if (currentState !== "running") {
        throw new Error(
          `Cannot stop service "${name}" from state "${currentState}".`,
        );
      }

      try {
        await runtime.stop();
      } catch (error) {
        this.lifecycle.setState(name, "failed");

        this.eventBus.publish({
          type: "service.failed",
          source: "core.service-manager",
          timestamp: Date.now(),
          payload: {
            service: name.trim().toLowerCase(),
            state: "failed",
            operation: "stop",
            error:
              error instanceof Error
                ? error.message
                : String(error),
          },
        });

        throw error;
      }

      this.lifecycle.setState(name, "stopped");

      this.eventBus.publish({
        type: "service.stopped",
        source: "core.service-manager",
        timestamp: Date.now(),
        payload: {
          service: name.trim().toLowerCase(),
          state: "stopped",
        },
      });
    });
  }

  getService(name: string): NexusService | undefined {
    return this.registry.get(name);
  }

  listServices(): NexusService[] {
    return this.registry.list();
  }

  getServiceState(name: string) {
    return this.lifecycle.getState(name);
  }

  setServiceState(name: string, newState: ServiceState): void {
    this.lifecycle.setState(name, newState);
  }

  unregisterService(name: string): boolean {
    const normalizedName = name.trim().toLowerCase();

    if (this.activeOperations.has(normalizedName)) {
      throw new Error(
        `Cannot unregister service "${normalizedName}" while an operation is running.`,
      );
    }
    
    const removed = this.registry.unregister(name);

    if (removed) {
      this.lifecycle.unregister(name);
      this.runtimes.unregister(name);
    }

    return removed;
  }
}