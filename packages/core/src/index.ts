export const NM_CORE_VERSION = "0.1.0";

export { ServiceRegistry } from "./service-registry.js";
export type { NexusService } from "./service-registry.js";

export function getCoreStatus(): string {
  return "NM Nexus Core is initialized.";
}

export { ServiceLifecycle } from "./service-lifecycle.js";
export type { ServiceState } from "./service-lifecycle.js";

export { CoreServiceManager } from "./service-manager.js";

export { ServiceRuntimeRegistry } from "./service-runtime.js";
export type { ServiceRuntimeAdapter } from "./service-runtime.js";

export { EventBus } from "./event-bus.js";
export type {
  NexusEvent,
  NexusEventHandler,
} from "./event-bus.js";