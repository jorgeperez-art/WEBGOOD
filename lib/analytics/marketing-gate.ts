import { marketingAllowed, type Consent } from "./consent-state";
import { ATTRIBUTION_STORAGE_KEY } from "@/lib/booking/attribution";
import { FUNNEL_SESSION_KEY } from "@/lib/analytics/funnel";

export const MARKETING_SESSION_KEYS = [ATTRIBUTION_STORAGE_KEY, FUNNEL_SESSION_KEY] as const;

/** UTM, embudo y píxel solo con consentimiento de marketing explícito. */
export function marketingTrackingAllowed(consent: Consent | "pending" | null | undefined): boolean {
  return marketingAllowed(consent);
}

type SessionStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

/** Borra UTM y el UUID del embudo. No toca la elección de cookies (localStorage). */
export function clearMarketingSessionState(storage: SessionStore | null | undefined) {
  if (!storage) return;
  for (const key of MARKETING_SESSION_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      /* sessionStorage no disponible */
    }
  }
}

export function readSessionItem(storage: SessionStore | null | undefined, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}
