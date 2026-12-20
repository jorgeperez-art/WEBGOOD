"use client";

import { ADS_PIXEL_ID } from "@/lib/analytics/pixel";
import { getConsent, marketingAllowed } from "@/lib/analytics/consent";
import {
  canSendMetaEvent,
  initiateCheckoutPayload,
  sanitizeMetaPayload,
  schedulePayload,
  viewContentPayload,
  type MetaEventPayload,
  type MetaStandardEvent,
} from "@/lib/analytics/events";

export { ADS_PIXEL_ID };

type Fbq = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: Fbq;
    __gvMetaPixelReady?: boolean;
  }
}

const fired = new Set<string>();

function onceKey(event: string, id: string) {
  return `${event}:${id}`;
}

function alreadyFired(event: string, id: string): boolean {
  const key = onceKey(event, id);
  if (fired.has(key)) return true;
  fired.add(key);
  return false;
}

/** Solo dispara si hay consentimiento de marketing y el píxel ya está cargado. */
export function trackMetaEvent(
  event: MetaStandardEvent,
  payload?: Record<string, unknown>,
  options?: { eventID?: string; onceId?: string },
) {
  if (typeof window === "undefined") return;
  if (!canSendMetaEvent(getConsent(), ADS_PIXEL_ID)) return;
  if (!marketingAllowed(getConsent())) return;
  if (options?.onceId && alreadyFired(event, options.onceId)) return;
  const clean = sanitizeMetaPayload(payload);
  if (options?.eventID) {
    window.fbq?.("track", event, clean, { eventID: options.eventID });
    return;
  }
  if (Object.keys(clean).length) window.fbq?.("track", event, clean);
  else window.fbq?.("track", event);
}

export function trackPageView() {
  trackMetaEvent("PageView");
}

export function trackBookingViewContent(storeName: string, path: string) {
  trackMetaEvent("ViewContent", viewContentPayload(storeName), { onceId: path });
}

export function trackBookingInitiateCheckout(storeName: string, slotKey: string) {
  trackMetaEvent("InitiateCheckout", initiateCheckoutPayload(storeName), { onceId: slotKey });
}

/**
 * Cita confirmada por el servidor. eventID coincide con el de la Conversions API.
 * Sin datos personales ni motivo sanitario.
 */
export function trackBookingConversion(storeName: string, eventId: string) {
  if (!eventId) return;
  trackMetaEvent("Schedule", schedulePayload(storeName), { eventID: eventId, onceId: eventId });
}

export function revokeMetaConsent() {
  if (typeof window === "undefined") return;
  window.fbq?.("consent", "revoke");
}

export type { MetaEventPayload };
