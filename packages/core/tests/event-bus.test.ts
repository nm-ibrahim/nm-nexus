import { describe, it, expect, vi } from "vitest";
import { EventBus } from "../src/index.js";

describe("EventBus", () => {
  it("subscribes to an event", () => {
    const eventBus = new EventBus();

    const handler = vi.fn();

    eventBus.subscribe("device.connected", handler);

    expect(eventBus.getSubscriberCount("device.connected")).toBe(1);
  });

  it("publishes events to subscribers", () => {
    const eventBus = new EventBus();

    const handler = vi.fn();

    eventBus.subscribe("device.connected", handler);

    const event = {
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {
        deviceName: "Lenovo Laptop",
      },
   };

    eventBus.publish(event);

    expect(handler).toHaveBeenCalledOnce();
    expect(handler).toHaveBeenCalledWith(event);
 });

 it("notifies all subscribers of an event", () => {
    const eventBus = new EventBus();

    const firstHandler = vi.fn();
    const secondHandler = vi.fn();
    const thirdHandler = vi.fn();

    eventBus.subscribe("device.connected", firstHandler);
    eventBus.subscribe("device.connected", secondHandler);
    eventBus.subscribe("device.connected", thirdHandler);

    const event = {
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {
        deviceName: "Lenovo Laptop",
     },
    };

    eventBus.publish(event);

    expect(firstHandler).toHaveBeenCalledOnce();
    expect(secondHandler).toHaveBeenCalledOnce();
    expect(thirdHandler).toHaveBeenCalledOnce();
 });

 it("unsubscribes a handler from an event", () => {
    const eventBus = new EventBus();

    const handler = vi.fn();

    const unsubscribe = eventBus.subscribe(
      "device.connected",
      handler,
    );

    unsubscribe();

    eventBus.publish({
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    });

    expect(handler).not.toHaveBeenCalled();
    expect(eventBus.getSubscriberCount("device.connected")).toBe(0);
  });

  it("clears all subscribers for a specific event", () => {
    const eventBus = new EventBus();

    const deviceHandler = vi.fn();
    const taskHandler = vi.fn();

    eventBus.subscribe("device.connected", deviceHandler);
    eventBus.subscribe("task.completed", taskHandler);

    eventBus.clear("device.connected");

    expect(eventBus.getSubscriberCount("device.connected")).toBe(0);
    expect(eventBus.getSubscriberCount("task.completed")).toBe(1);
  });

  it("clears all event subscriptions", () => {
    const eventBus = new EventBus();

    const deviceHandler = vi.fn();
    const taskHandler = vi.fn();

    eventBus.subscribe("device.connected", deviceHandler);
    eventBus.subscribe("task.completed", taskHandler);

    eventBus.clearAll();

    expect(eventBus.getSubscriberCount("device.connected")).toBe(0);
    expect(eventBus.getSubscriberCount("task.completed")).toBe(0);
  });

  it("does not register the same handler twice", () => {
    const eventBus = new EventBus();

    const handler = vi.fn();

    eventBus.subscribe("device.connected", handler);
    eventBus.subscribe("device.connected", handler);

    expect(eventBus.getSubscriberCount("device.connected")).toBe(1);

    eventBus.publish({
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    });

    expect(handler).toHaveBeenCalledOnce();
  });

  it("normalizes event types when subscribing and publishing", () => {
    const eventBus = new EventBus();

    const handler = vi.fn();

    eventBus.subscribe(" DEVICE.CONNECTED ", handler);

    eventBus.publish({
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    });

    expect(handler).toHaveBeenCalledOnce();
    expect(eventBus.getSubscriberCount(" DEVICE.CONNECTED ")).toBe(1);
  });

  it("does not throw when publishing an event without subscribers", () => {
    const eventBus = new EventBus();

    expect(() => {
      eventBus.publish({
        type: "device.connected",
        source: "device-manager",
        timestamp: Date.now(),
        payload: {},
     });
    }).not.toThrow();
  });

  it("rejects events with an empty type", () => {
    const eventBus = new EventBus();

    expect(() => {
      eventBus.publish({
        type: "   ",
        source: "device-manager",
        timestamp: Date.now(),
        payload: {},
      });
    }).toThrow("Event type cannot be empty.");
  });

  it("rejects events with an empty source", () => {
    const eventBus = new EventBus();

    expect(() => {
      eventBus.publish({
        type: "device.connected",
        source: "   ",
        timestamp: Date.now(),
        payload: {},
      });
    }).toThrow("Event source cannot be empty.");
  });

  it("rejects events with an invalid timestamp", () => {
    const eventBus = new EventBus();

    expect(() => {
      eventBus.publish({
        type: "device.connected",
        source: "device-manager",
        timestamp: Number.NaN,
        payload: {},
      });
    }).toThrow("Event timestamp must be a valid number.");
  });

  it("notifies all subscribers even when one handler throws an error", () => {
    const eventBus = new EventBus();

    const firstHandler = vi.fn(() => {
      throw new Error("First handler failed.");
    });

    const secondHandler = vi.fn();
    const thirdHandler = vi.fn();

    eventBus.subscribe("device.connected", firstHandler);
    eventBus.subscribe("device.connected", secondHandler);
    eventBus.subscribe("device.connected", thirdHandler);

    const event = {
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    };

    expect(() => eventBus.publish(event)).toThrow(AggregateError);

    expect(firstHandler).toHaveBeenCalledOnce();
    expect(secondHandler).toHaveBeenCalledOnce();
    expect(thirdHandler).toHaveBeenCalledOnce();
  });

  it("includes all handler errors in the AggregateError", () => {
    const eventBus = new EventBus();

    const firstError = new Error("First handler failed.");
    const secondError = new Error("Second handler failed.");

    eventBus.subscribe("device.connected", () => {
      throw firstError;
    });

    eventBus.subscribe("device.connected", () => {
      throw secondError;
    });

    let thrownError: unknown;

    try {
      eventBus.publish({
        type: "device.connected",
        source: "device-manager",
        timestamp: Date.now(),
        payload: {},
      });
    } catch (error) {
      thrownError = error;
    }

    expect(thrownError).toBeInstanceOf(AggregateError);
    expect((thrownError as AggregateError).errors).toEqual([
      firstError,
      secondError,
    ]);
  });

  it("rejects subscriptions with an empty event type", () => {
    const eventBus = new EventBus();

    expect(() => eventBus.subscribe("   ", vi.fn())).toThrow(
      "Event type cannot be empty.",
    );
  });

  it("rejects clearing subscriptions with an empty event type", () => {
    const eventBus = new EventBus();

    expect(() => eventBus.clear("   ")).toThrow(
      "Event type cannot be empty.",
    );
  });

  it("rejects subscriber count checks with an empty event type", () => {
    const eventBus = new EventBus();

    expect(() => eventBus.getSubscriberCount("   ")).toThrow(
      "Event type cannot be empty.",
    );
  });

  it("uses a subscription snapshot when handlers unsubscribe during publishing", () => {
    const eventBus = new EventBus();

    const firstHandler = vi.fn();
    const secondHandler = vi.fn();

    let unsubscribeSecond = () => {};

    firstHandler.mockImplementation(() => {
      unsubscribeSecond();
    });

    eventBus.subscribe("device.connected", firstHandler);
    unsubscribeSecond = eventBus.subscribe(
      "device.connected",
      secondHandler,
    );

    const event = {
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    };

    eventBus.publish(event);

    expect(firstHandler).toHaveBeenCalledOnce();
    expect(secondHandler).toHaveBeenCalledOnce();

    eventBus.publish(event);

    expect(firstHandler).toHaveBeenCalledTimes(2);
    expect(secondHandler).toHaveBeenCalledOnce();
  });

  it("does not let an old unsubscribe callback remove newer subscriptions", () => {
    const eventBus = new EventBus();

    const oldUnsubscribe = eventBus.subscribe(
      "device.connected",
      vi.fn(),
    );

    eventBus.clear("device.connected");

    const newHandler = vi.fn();

    eventBus.subscribe("device.connected", newHandler);

    oldUnsubscribe();

    eventBus.publish({
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    });

    expect(newHandler).toHaveBeenCalledOnce();
  });

  it("does not notify newly subscribed handlers during the current publish", () => {
    const eventBus = new EventBus();

    const lateHandler = vi.fn();

    const firstHandler = vi.fn(() => {
      eventBus.subscribe("device.connected", lateHandler);
    });

    eventBus.subscribe("device.connected", firstHandler);

    const event = {
      type: "device.connected",
      source: "device-manager",
      timestamp: Date.now(),
      payload: {},
    };

    eventBus.publish(event);

    expect(firstHandler).toHaveBeenCalledOnce();
    expect(lateHandler).not.toHaveBeenCalled();

    eventBus.publish(event);

    expect(firstHandler).toHaveBeenCalledTimes(2);
    expect(lateHandler).toHaveBeenCalledOnce();
  });
});