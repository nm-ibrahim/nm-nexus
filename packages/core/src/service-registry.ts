export interface NexusService {
  name: string;
  version: string;
}

export class ServiceRegistry {
  private services = new Map<string, NexusService>();

  private normalizeName(name: string): string {
    return name.trim().toLowerCase();
  }

  register(service: NexusService): void {
    if (typeof service !== "object" || service === null) {
       throw new Error("Invalid service: expected a service object.");
    }
    
    if (
      typeof service.name !== "string" ||
      service.name.trim().length === 0
    ) {
      throw new Error("Service name cannot be empty.");
    }

    if (
      typeof service.version !== "string" ||
      service.version.trim().length === 0
    ) {
      throw new Error("Service version cannot be empty.");
    }

    const normalizedName = this.normalizeName(service.name);

    if (this.services.has(normalizedName)) {
      throw new Error(
        `Service "${normalizedName}" is already registered.`,
      );
    }

    this.services.set(normalizedName, {
      name: normalizedName,
      version: service.version.trim(),
    });
  }

  get(name: string): NexusService | undefined {
    return this.services.get(this.normalizeName(name));
  }

  has(name: string): boolean {
    return this.services.has(this.normalizeName(name));
  }

  unregister(name: string): boolean {
    return this.services.delete(this.normalizeName(name));
  }

  list(): NexusService[] {
    return Array.from(this.services.values());
  }
}