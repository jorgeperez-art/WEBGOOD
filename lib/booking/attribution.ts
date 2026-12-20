/**
 * De dónde viene una reserva (campañas de Instagram/Facebook, ficha de Google, etc.).
 * Se lee de la URL de llegada y, solo con consentimiento de marketing,
 * se conserva en sessionStorage durante el flujo y se guarda en la cita.
 */
export const ATTRIBUTION_FIELDS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "landing_path",
  "referrer_host",
] as const;

export type AttributionField = (typeof ATTRIBUTION_FIELDS)[number];
export type Attribution = Partial<Record<AttributionField, string>>;

export const ATTRIBUTION_STORAGE_KEY = "gv_attribution_v1";

const SAFE = /^[\p{L}\p{N}_\-.+/ ]{1,100}$/u;
/** El nombre del anuncio (utm_content) no tiene un formato fijo: se acepta cualquier texto. */
const UTM_CONTENT_MAX = 500;
const CONTROL = /[\u0000-\u001F\u007F\u2028\u2029]/g;

function cleanUtmContent(value: string): string {
  return value.replace(CONTROL, "").trim().slice(0, UTM_CONTENT_MAX);
}

/**
 * Valida lo que llega del navegador (no es de fiar).
 * utm_source, utm_medium, utm_campaign, utm_term, landing_path y referrer_host: letras, números y _-.+/ y espacios, hasta 100.
 * utm_content: cualquier valor (el nombre del anuncio), sin caracteres de control y hasta 500.
 */
export function cleanAttribution(raw: Record<string, unknown>): Attribution {
  const out: Attribution = {};
  for (const field of ATTRIBUTION_FIELDS) {
    const value = typeof raw[field] === "string" ? raw[field].trim() : "";
    if (!value) continue;
    if (field === "utm_content") {
      const content = cleanUtmContent(value);
      if (content) out.utm_content = content;
      continue;
    }
    if (!SAFE.test(value)) continue;
    // utm_term puede llevar mayúsculas (nombre del anuncio); el resto va en minúsculas.
    out[field] = field === "utm_term" || field === "landing_path" ? value : value.toLowerCase();
  }
  return out;
}

/** Combina lo ya guardado con lo que llega ahora. Los UTM nuevos de la URL pisan a los anteriores. */
export function mergeAttribution(stored: Attribution, incoming: Attribution): Attribution {
  const next: Attribution = { ...stored };
  for (const field of ATTRIBUTION_FIELDS) {
    const value = incoming[field];
    if (!value) continue;
    if (field === "landing_path" || field === "referrer_host") {
      next[field] ??= value;
      continue;
    }
    next[field] = value;
  }
  return next;
}

export function attributionFromSearch(search: string, landingPath: string, referrerHost: string): Attribution {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw: Record<string, unknown> = { landing_path: landingPath, referrer_host: referrerHost };
  for (const field of ATTRIBUTION_FIELDS) {
    if (field === "landing_path" || field === "referrer_host") continue;
    const value = params.get(field);
    if (value) raw[field] = value;
  }
  return cleanAttribution(raw);
}

/** Una línea legible para las notas de la cita; así se ve en la agenda sin tocar la app. Null si no hay origen. */
export function attributionNote(a: Attribution | undefined): string | null {
  if (!a) return null;
  const parts = [a.utm_source, a.utm_medium, a.utm_campaign, a.utm_content].filter(Boolean);
  if (parts.length) return `Origen: ${parts.join(" / ")}`;
  return a.referrer_host ? `Origen: ${a.referrer_host}` : null;
}

/** Columnas UTM para insertar en appointments. Solo las que tienen valor. */
export function attributionColumns(a: Attribution | undefined): Attribution {
  return a ? cleanAttribution(a) : {};
}
