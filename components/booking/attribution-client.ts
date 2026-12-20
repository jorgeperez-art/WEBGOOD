import {
  ATTRIBUTION_FIELDS,
  ATTRIBUTION_STORAGE_KEY,
  attributionFromSearch,
  cleanAttribution,
  mergeAttribution,
  type Attribution,
} from "@/lib/booking/attribution";
import { getConsent } from "@/lib/analytics/consent";
import { marketingTrackingAllowed } from "@/lib/analytics/marketing-gate";

function readStored(): Attribution {
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return {};
    return cleanAttribution(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return {};
  }
}

function writeStored(value: Attribution) {
  try {
    window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* sessionStorage no disponible */
  }
}

function referrerHost(): string {
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    if (host && !host.endsWith("goodview.es")) return host;
  } catch {
    /* referrer no válido */
  }
  return "";
}

function attributionFromCurrentUrl(): Attribution {
  return attributionFromSearch(window.location.search, window.location.pathname, referrerHost());
}

/**
 * Captura UTM de la URL actual. Solo con consentimiento de marketing.
 * Al aceptar en la landing, hay que llamarla en ese momento para no perder los UTM.
 */
export function persistAttributionFromLocation() {
  if (typeof window === "undefined") return;
  if (!marketingTrackingAllowed(getConsent())) return;
  writeStored(mergeAttribution(readStored(), attributionFromCurrentUrl()));
}

export function currentAttribution(): Attribution {
  if (typeof window === "undefined") return {};
  if (!marketingTrackingAllowed(getConsent())) return {};
  persistAttributionFromLocation();
  const stored = readStored();
  if (Object.keys(stored).length) return stored;
  return attributionFromCurrentUrl();
}

/** Añade UTM al formulario solo si hay consentimiento de marketing. */
export function appendAttribution(formData: FormData) {
  if (typeof window === "undefined") return;
  if (!marketingTrackingAllowed(getConsent())) return;
  const attribution = currentAttribution();
  for (const field of ATTRIBUTION_FIELDS) {
    const value = attribution[field];
    if (value) formData.set(field, value);
  }
}
