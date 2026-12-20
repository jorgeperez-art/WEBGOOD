"use client";

import { currentAttribution } from "@/components/booking/attribution-client";
import { FUNNEL_SESSION_KEY, type FunnelStep } from "@/lib/analytics/funnel";

const fired = new Set<string>();

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** UUID anónimo de la visita. sessionStorage, nunca cookie. */
export function getFunnelSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(FUNNEL_SESSION_KEY);
    if (existing) return existing;
    const id = randomId();
    window.sessionStorage.setItem(FUNNEL_SESSION_KEY, id);
    return id;
  } catch {
    return randomId();
  }
}

/** Envía un paso del embudo. Sin cookies, sin PII y sin motivo de la cita. */
export function trackFunnelStep(step: FunnelStep, store?: string | null) {
  if (typeof window === "undefined") return;
  const sessionId = getFunnelSessionId();
  const once = `${sessionId}:${step}:${store ?? ""}`;
  if (fired.has(once)) return;
  fired.add(once);

  const attribution = currentAttribution();
  const body = JSON.stringify({
    sessionId,
    step,
    store: store ?? null,
    ...attribution,
  });

  const send = () =>
    fetch("/api/booking-funnel", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);

  void send();
}
