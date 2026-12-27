import { marketingAllowed, type Consent } from "./consent-state";

export const APPOINTMENT_CATEGORY = "appointment";
export const BOOKING_CONTENT_NAME = "Reserva cita";

export type MetaStandardEvent =
  | "PageView"
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Schedule"
  | "Purchase";

export type MetaEventPayload = {
  content_name?: string;
  content_category?: string;
  store?: string;
  content_ids?: string[];
  content_type?: string;
  value?: number;
  currency?: string;
  num_items?: number;
};

const BLOCKED_KEYS = /^(email|phone|name|nombre|telefono|teléfono|reason|motivo|notes|comentario|em|ph|fn|ln)$/i;
const BLOCKED_VALUE = /@|\+?\d[\d\s-]{7,}\d/;

/** Parámetros de ViewContent al entrar en /cita/[tienda]. */
export function viewContentPayload(storeName: string): MetaEventPayload {
  return {
    content_name: BOOKING_CONTENT_NAME,
    content_category: APPOINTMENT_CATEGORY,
    store: storeName,
  };
}

export function initiateCheckoutPayload(storeName: string): MetaEventPayload {
  return { content_category: APPOINTMENT_CATEGORY, store: storeName };
}

export function schedulePayload(storeName: string): MetaEventPayload {
  return { content_category: APPOINTMENT_CATEGORY, store: storeName };
}

/**
 * Quita cualquier dato personal o motivo sanitario. Los eventos de cita
 * llevan categoría genérica y tienda; los de la tienda online, ficha, importe y moneda.
 */
export function sanitizeMetaPayload(payload: Record<string, unknown> | undefined): MetaEventPayload {
  const out: MetaEventPayload = {};
  if (!payload) return out;
  for (const [key, value] of Object.entries(payload)) {
    if (BLOCKED_KEYS.test(key)) continue;
    if (key === "content_name" || key === "content_category" || key === "store" || key === "content_type" || key === "currency") {
      if (typeof value !== "string") continue;
      if (BLOCKED_VALUE.test(value)) continue;
      out[key] = value;
      continue;
    }
    if (key === "content_ids" && Array.isArray(value)) {
      const ids = value.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 80 && !BLOCKED_VALUE.test(id));
      if (ids.length) out.content_ids = ids.slice(0, 30);
      continue;
    }
    if ((key === "value" || key === "num_items") && typeof value === "number" && Number.isFinite(value) && value >= 0) {
      out[key] = value;
    }
  }
  return out;
}

export function canSendMetaEvent(consent: Consent | "pending" | null | undefined, pixelId: string): boolean {
  return Boolean(pixelId) && marketingAllowed(consent);
}

/** event_id estable de la reserva, para deduplicar navegador y servidor. */
export function bookingEventId(appointmentId: string): string {
  return appointmentId.trim();
}
