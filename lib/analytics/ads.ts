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
import { clearMetaPixelCookies } from "@/lib/analytics/meta-cookies";
import { clearMarketingSessionState } from "@/lib/analytics/marketing-gate";
import { createPixelEventQueue, type QueuedPixelEvent } from "@/lib/analytics/pixel-queue";

export { ADS_PIXEL_ID };

type Fbq = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: Fbq;
    __gvMetaPixelReady?: boolean;
  }
}

const PIXEL_READY_EVENT = "gv-meta-pixel-ready";

function fbqReady(): boolean {
  return typeof window !== "undefined" && typeof window.fbq === "function";
}

function sendToFbq(item: QueuedPixelEvent): boolean {
  if (!fbqReady()) return false;
  const clean = sanitizeMetaPayload(item.payload);
  if (item.eventID) {
    window.fbq?.("track", item.event, clean, { eventID: item.eventID });
    return true;
  }
  if (Object.keys(clean).length) window.fbq?.("track", item.event, clean);
  else window.fbq?.("track", item.event);
  return true;
}

const queue = createPixelEventQueue(sendToFbq);
let revokedWhileLoaded = false;

function flushWhenReady() {
  if (!fbqReady()) return;
  window.__gvMetaPixelReady = true;
  queue.markReady();
}

if (typeof window !== "undefined") {
  window.addEventListener(PIXEL_READY_EVENT, flushWhenReady);
}

/** El script del píxel ya creó fbq: se pueden enviar los eventos en cola. */
export function markMetaPixelReady() {
  if (typeof window === "undefined") return;
  flushWhenReady();
  window.dispatchEvent(new Event(PIXEL_READY_EVENT));
}

/** Solo dispara si hay consentimiento de marketing. Si fbq aún no está, encola. */
export function trackMetaEvent(
  event: MetaStandardEvent,
  payload?: Record<string, unknown>,
  options?: { eventID?: string; onceId?: string },
) {
  if (typeof window === "undefined") return;
  const allowed = canSendMetaEvent(getConsent(), ADS_PIXEL_ID) && marketingAllowed(getConsent());
  if (fbqReady()) flushWhenReady();
  queue.dispatch({ event, payload, eventID: options?.eventID, onceId: options?.onceId }, allowed);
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

export function trackStoreViewContent(product: { slug: string; title: string; priceCents: number; category: string | null }) {
  trackMetaEvent(
    "ViewContent",
    {
      content_name: product.title,
      content_category: product.category ?? "tienda",
      content_ids: [product.slug],
      content_type: "product",
      value: product.priceCents / 100,
      currency: "EUR",
    },
    { onceId: product.slug },
  );
}

export function trackStoreAddToCart(product: { slug: string; title: string; priceCents: number }, qty: number) {
  trackMetaEvent("AddToCart", {
    content_name: product.title,
    content_ids: [product.slug],
    content_type: "product",
    value: (product.priceCents * qty) / 100,
    currency: "EUR",
    num_items: qty,
  });
}

export function trackStoreInitiateCheckout(input: { slugs: string[]; valueCents: number; numItems: number }) {
  trackMetaEvent("InitiateCheckout", {
    content_ids: input.slugs,
    content_type: "product",
    value: input.valueCents / 100,
    currency: "EUR",
    num_items: input.numItems,
  });
}

export function trackStorePurchase(input: { slugs: string[]; valueCents: number; eventId: string }) {
  if (!input.eventId) return;
  trackMetaEvent(
    "Purchase",
    {
      content_ids: input.slugs,
      content_type: "product",
      value: input.valueCents / 100,
      currency: "EUR",
    },
    { eventID: input.eventId, onceId: input.eventId },
  );
}

export function revokeMetaConsent() {
  if (typeof window === "undefined") return;
  window.fbq?.("consent", "revoke");
  clearMetaPixelCookies();
  try {
    clearMarketingSessionState(window.sessionStorage);
  } catch {
    /* sessionStorage no disponible */
  }
  queue.dropPending();
  window.__gvMetaPixelReady = false;
  revokedWhileLoaded = Boolean(window.fbq);
}

/**
 * Reaceptar en la misma sesión: el script no se vuelve a ejecutar si fbq ya existe.
 * Hay que conceder consentimiento, reiniciar y mandar PageView a mano.
 */
export function reactivateMetaPixel(): boolean {
  if (typeof window === "undefined") return false;
  if (!canSendMetaEvent(getConsent(), ADS_PIXEL_ID)) return false;
  if (!fbqReady()) return false;
  window.fbq?.("consent", "grant");
  window.fbq?.("init", ADS_PIXEL_ID);
  if (revokedWhileLoaded) {
    window.fbq?.("track", "PageView");
    revokedWhileLoaded = false;
  }
  markMetaPixelReady();
  return true;
}

export function metaPixelWasRevokedInSession() {
  return revokedWhileLoaded;
}

export type { MetaEventPayload };
