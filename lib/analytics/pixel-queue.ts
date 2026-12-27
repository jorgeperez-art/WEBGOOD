export type PixelEventName = "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "Schedule" | "Purchase";

export type QueuedPixelEvent = {
  event: PixelEventName;
  payload?: Record<string, unknown>;
  eventID?: string;
  onceId?: string;
};

export type DispatchResult = "sent" | "queued" | "duplicate" | "blocked";

function onceKey(event: string, onceId: string) {
  return `${event}:${onceId}`;
}

/**
 * Cola de eventos del píxel. No marca una acción como hecha hasta enviarla
 * de verdad, para no perder un ViewContent temprano mientras carga fbevents.js.
 */
export function createPixelEventQueue(send: (item: QueuedPixelEvent) => boolean) {
  const fired = new Set<string>();
  const pending: QueuedPixelEvent[] = [];
  let ready = false;

  function alreadyHandled(item: QueuedPixelEvent): boolean {
    if (!item.onceId) return false;
    const key = onceKey(item.event, item.onceId);
    if (fired.has(key)) return true;
    return pending.some((queued) => queued.onceId && onceKey(queued.event, queued.onceId) === key);
  }

  function deliver(item: QueuedPixelEvent): DispatchResult {
    if (alreadyHandled(item)) return "duplicate";
    if (!ready) {
      pending.push(item);
      return "queued";
    }
    if (!send(item)) {
      pending.push(item);
      return "queued";
    }
    if (item.onceId) fired.add(onceKey(item.event, item.onceId));
    return "sent";
  }

  function flush() {
    if (!ready) return;
    const batch = pending.splice(0, pending.length);
    for (const item of batch) deliver(item);
  }

  return {
    dispatch(item: QueuedPixelEvent, allowed: boolean): DispatchResult {
      if (!allowed) return "blocked";
      return deliver(item);
    },
    markReady() {
      ready = true;
      flush();
    },
    markNotReady() {
      ready = false;
    },
    /** Al revocar, se tiran los eventos aún no enviados. Los ya enviados no se repiten. */
    dropPending() {
      pending.splice(0, pending.length);
      ready = false;
    },
    pendingCount() {
      return pending.length;
    },
    firedCount() {
      return fired.size;
    },
    isReady() {
      return ready;
    },
  };
}
