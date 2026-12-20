import {
  ATTRIBUTION_FIELDS,
  ATTRIBUTION_STORAGE_KEY,
  attributionFromSearch,
  cleanAttribution,
  mergeAttribution,
  type Attribution,
} from "@/lib/booking/attribution";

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
    /* sessionStorage no disponible: se usará la URL actual al enviar */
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

/** Captura UTM de la URL de llegada y los conserva durante toda la visita. */
export function persistAttributionFromLocation() {
  if (typeof window === "undefined") return;
  const incoming = attributionFromSearch(window.location.search, window.location.pathname, referrerHost());
  writeStored(mergeAttribution(readStored(), incoming));
}

export function currentAttribution(): Attribution {
  if (typeof window === "undefined") return {};
  persistAttributionFromLocation();
  const stored = readStored();
  if (Object.keys(stored).length) return stored;
  return attributionFromSearch(window.location.search, window.location.pathname, referrerHost());
}

/**
 * Añade al formulario el origen de la visita (UTM persistidos + URL actual).
 */
export function appendAttribution(formData: FormData) {
  if (typeof window === "undefined") return;
  const attribution = currentAttribution();
  for (const field of ATTRIBUTION_FIELDS) {
    const value = attribution[field];
    if (value) formData.set(field, value);
  }
}
