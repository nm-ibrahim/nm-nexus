export interface NexusEvent<T = unknown> {
  type: string;
  source: string;
  timestamp: number;
  payload: T;
}

export type NexusEventHandler<T = unknown> = (
  event: NexusEvent<T>,
) => void;

export class EventBus {
  private handlers = new Map<
    string,
    Set<NexusEventHandler>
  >();

  subscribe<T = unknown>(
    eventType: string,
    handler: NexusEventHandler<T>,
  ): () => void {
    const normalizedType = eventType.trim().toLowerCase();

    if (!normalizedType) {
      throw new Error("Event type cannot be empty.");
    }

    let eventHandlers = this.handlers.get(normalizedType);

    if (!eventHandlers) {
      eventHandlers = new Set();
      this.handlers.set(normalizedType, eventHandlers);
    }

    eventHandlers.add(handler as NexusEventHandler);

    return () => {
      eventHandlers.delete(handler as NexusEventHandler);

      if (eventHandlers.size === 0) {
        this.handlers.delete(normalizedType);
      }
    };
 }

 publish<T = unknown>(event: NexusEvent<T>): void {
   const normalizedType = event.type.trim().toLowerCase();

   if (!normalizedType) {
     throw new Error("Event type cannot be empty.");
   }

   if (!event.source.trim()) {
     throw new Error("Event source cannot be empty.");
   }

   if (!Number.isFinite(event.timestamp)) {
     throw new Error("Event timestamp must be a valid number.");
   }

   const eventHandlers = this.handlers.get(normalizedType);

   if (!eventHandlers) {
     return;
   }

   for (const handler of [...eventHandlers]) {
     handler(event);
   }
 }

 clear(eventType: string): void {
   const normalizedType = eventType.trim().toLowerCase();

   if (!normalizedType) {
     throw new Error("Event type cannot be empty.");
   }

   this.handlers.delete(normalizedType);
 }

 clearAll(): void {
   this.handlers.clear();
 }

 getSubscriberCount(eventType: string): number {
   const normalizedType = eventType.trim().toLowerCase();

   if (!normalizedType) {
     throw new Error("Event type cannot be empty.");
   }

   return this.handlers.get(normalizedType)?.size ?? 0;
 }
}