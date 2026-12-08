export interface ServiceRuntimeAdapter {
  initialize(): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export class ServiceRuntimeRegistry {
  private runtimes = new Map<string, ServiceRuntimeAdapter>();

  private validateRuntime(runtime: ServiceRuntimeAdapter): void {
    if (typeof runtime !== "object" || runtime === null) {
      throw new Error("Invalid runtime: expected a runtime object.");
    }

    if (typeof runtime.initialize !== "function") {
      throw new Error("Invalid runtime: initialize() method is required.");
    }

    if (typeof runtime.start !== "function") {
      throw new Error("Invalid runtime: start() method is required.");
    }

    if (typeof runtime.stop !== "function") {
      throw new Error("Invalid runtime: stop() method is required.");
    }
  }

  register(name: string, runtime: ServiceRuntimeAdapter): void {
    const normalizedName = name.trim().toLowerCase();

    this.validateRuntime(runtime);

    if (!normalizedName) {
      throw new Error("Service name cannot be empty.");
    }

    if (this.runtimes.has(normalizedName)) {
      throw new Error(
        `Runtime for service "${normalizedName}" is already registered.`,
      );
    }

    this.runtimes.set(normalizedName, runtime);
  }

  get(name: string): ServiceRuntimeAdapter | undefined {
    return this.runtimes.get(name.trim().toLowerCase());
  }

  unregister(name: string): boolean {
    return this.runtimes.delete(name.trim().toLowerCase());
  }
}