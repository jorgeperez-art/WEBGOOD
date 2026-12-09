/**
 * De dónde viene una reserva (campañas de Instagram/Facebook, ficha de Google, etc.).
 * Se lee de la URL en el navegador en el momento de reservar y NO se guarda en cookies ni en
 * localStorage: va en el formulario y se guarda solo en la cita. Por eso no necesita banner de cookies.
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

/** Una línea legible para las notas de la cita; así se ve en la agenda sin tocar la app. Null si no hay origen. */
export function attributionNote(a: Attribution | undefined): string | null {
  if (!a) return null;
  const parts = [a.utm_source, a.utm_medium, a.utm_campaign, a.utm_content].filter(Boolean);
  if (parts.length) return `Origen: ${parts.join(" / ")}`;
  return a.referrer_host ? `Origen: ${a.referrer_host}` : null;
}
