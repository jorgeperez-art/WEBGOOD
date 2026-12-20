import { ATTRIBUTION_FIELDS, cleanAttribution, type Attribution } from "@/lib/booking/attribution";

export const FUNNEL_STEPS = [
  "view_booking_page",
  "choose_reason",
  "view_days",
  "choose_day_time",
  "view_contact_form",
  "confirm_booking",
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number];

export const FUNNEL_SESSION_KEY = "gv_funnel_sid";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORE = /^[\p{L}\p{N} .'-]{1,80}$/u;
const BLOCKED = /reason|motivo|email|phone|name|nombre|telefono|notes|salud|diagn/i;

export type FunnelEventInput = {
  sessionId: string;
  step: FunnelStep;
  store?: string | null;
  attribution?: Attribution;
};

export function isFunnelStep(value: unknown): value is FunnelStep {
  return typeof value === "string" && (FUNNEL_STEPS as readonly string[]).includes(value);
}

export function isSessionId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Deja solo UUID de visita, paso, tienda y UTM. Cualquier PII o motivo se descarta. */
export function sanitizeFunnelEvent(raw: Record<string, unknown>): FunnelEventInput | null {
  if (!isSessionId(raw.sessionId) || !isFunnelStep(raw.step)) return null;
  for (const key of Object.keys(raw)) {
    if (BLOCKED.test(key)) return null;
  }
  const storeRaw = typeof raw.store === "string" ? raw.store.trim() : "";
  const store = storeRaw && STORE.test(storeRaw) ? storeRaw : null;
  const attribution = cleanAttribution(raw);
  return { sessionId: raw.sessionId.toLowerCase(), step: raw.step, store, attribution };
}

export function funnelRow(event: FunnelEventInput) {
  const row: Record<string, string | null> = {
    session_id: event.sessionId,
    step: event.step,
    store: event.store ?? null,
  };
  for (const field of ATTRIBUTION_FIELDS) {
    row[field] = event.attribution?.[field] ?? null;
  }
  return row;
}
