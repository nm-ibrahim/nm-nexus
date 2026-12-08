export type ServiceState =
  | "registered"
  | "initialized"
  | "running"
  | "stopped"
  | "failed";

export class ServiceLifecycle {
  private states = new Map<string, ServiceState>();

  register(name: string): void {
    const normalizedName = name.trim().toLowerCase();

    if (!normalizedName) {
      throw new Error("Service name cannot be empty.");
    }

    if (this.states.has(normalizedName)) {
      throw new Error(
        `Service "${normalizedName}" is already registered.`,
      );
    }

    this.states.set(normalizedName, "registered");
  }

  getState(name: string): ServiceState | undefined {
    return this.states.get(name.trim().toLowerCase());
  }

  unregister(name: string): boolean {
    return this.states.delete(name.trim().toLowerCase());
  }

  setState(name: string, newState: ServiceState): void {
    const normalizedName = name.trim().toLowerCase();
    const currentState = this.states.get(normalizedName);

    if (!currentState) {
      throw new Error(`Service "${normalizedName}" is not registered.`);
    }

    const allowedTransitions: Record<ServiceState, ServiceState[]> = {
      registered: ["initialized", "failed"],
      initialized: ["running", "stopped", "failed"],
      running: ["stopped", "failed"],
      stopped: ["initialized", "failed"],
      failed: ["initialized", "stopped"],
    };

    if (!allowedTransitions[currentState].includes(newState)) {
      throw new Error(
        `Cannot transition service "${normalizedName}" from "${currentState}" to "${newState}".`,
      );
    }

    this.states.set(normalizedName, newState);
    }
}