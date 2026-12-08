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

/** Valida lo que llega del navegador (no es de fiar): solo letras, números y _-.+/ y espacios, hasta 100. */
export function cleanAttribution(raw: Record<string, unknown>): Attribution {
  const out: Attribution = {};
  for (const field of ATTRIBUTION_FIELDS) {
    const value = typeof raw[field] === "string" ? (raw[field] as string).trim() : "";
    if (!value || !SAFE.test(value)) continue;
    // utm_content y utm_term pueden llevar mayúsculas (nombre del anuncio); el resto va en minúsculas.
    out[field] = field === "utm_content" || field === "utm_term" || field === "landing_path" ? value : value.toLowerCase();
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
