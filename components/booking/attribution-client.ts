import { ATTRIBUTION_FIELDS } from "@/lib/booking/attribution";

/**
 * Añade al formulario el origen de la visita (parámetros utm_* de la URL, página de entrada y
 * dominio de procedencia). Se lee al enviar; no se guarda nada en el navegador.
 */
export function appendAttribution(formData: FormData) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const field of ATTRIBUTION_FIELDS) {
    if (field === "landing_path" || field === "referrer_host") continue;
    const value = params.get(field);
    if (value) formData.set(field, value);
  }
  formData.set("landing_path", window.location.pathname);
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    // Solo los clics que vienen de fuera de goodview.es.
    if (host && !host.endsWith("goodview.es")) formData.set("referrer_host", host);
  } catch {
    /* referrer no válido: se ignora */
  }
}
