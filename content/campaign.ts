import { isTbc, stores, type Store } from "@/content/site";

/**
 * Landing de campaña /cita (anuncios y enlaces de Instagram, Facebook y la ficha de Google).
 *
 * Mensaje por defecto: "Reserva tu cita online, tú eliges día y hora".
 * El gancho de la campaña (si hay oferta o no) TODAVÍA NO está decidido por Jorge.
 * No añadir ofertas, precios, descuentos ni condiciones sin que Jorge los confirme.
 *
 * Neutralidad: las rutas, los parámetros UTM y los datos que se envían a Meta no deben llevar palabras
 * de salud (Meta las restringe). Por eso la ruta es /cita y utm_campaign es "citas-2026-12".
 */

/** Mensaje por defecto de la landing. */
export const DEFAULT_HEADLINE = "Reserva tu cita online, tú eliges día y hora";

export const copyPlaceholder = (label: string) => `[TEXTO COPYWRITER: ${label}]`;
export const isCopyPlaceholder = (value: string) => value.startsWith("[TEXTO COPYWRITER");

export const campaign = {
  /**
   * Motivo de reserva ya elegido en la landing (texto de content/site.ts → bookingReasons), o null para
   * que la persona lo elija. Por defecto null: la landing es neutra y solo deja elegida la tienda.
   * Ojo: el motivo viaja en la confirmación de la reserva (no se envía a Meta).
   */
  presetReason: null as string | null,
  /** Valor por defecto de utm_campaign para los enlaces de esta campaña. */
  utmCampaign: "citas-2026-12",
  copy: {
    /** Titular: ya escrito, neutro. El Copywriter puede proponer otra versión y Jorge aprobarla. */
    title: DEFAULT_HEADLINE,
    /**
     * Frase de apoyo. Vacío hasta que el Copywriter entregue el texto: no se pinta y no bloquea la publicación.
     * No inventar ofertas, precios ni condiciones.
     */
    lead: "",
    /** Solo si Jorge aprueba una oferta más adelante. Vacío = no se enseña y no bloquea la publicación. */
    conditions: "",
    /** Línea de confianza. Vacía hasta que el Copywriter entregue el texto: no se pinta. */
    trust: "",
  },
} as const;

/** Slug de la URL → tienda. Coincide con branches.slug del ERP. */
export const landingStores: Record<string, Store["id"]> = {
  arona: "arona",
  "puerto-de-la-cruz": "puerto",
};

export function landingStoreBySlug(slug: string): Store | undefined {
  const id = landingStores[slug];
  return stores.find((s) => s.id === id);
}

/**
 * Slugs que responden en producción.
 * Arona está en pausa: para volver a publicar /cita/arona, añade "arona" aquí.
 * En preview y en local siguen activas todas las de landingStores.
 */
export const productionLandingSlugs = ["puerto-de-la-cruz"] as const;

const productionLandingSlugSet: ReadonlySet<string> = new Set(productionLandingSlugs);

export function isLandingPublished(slug: string): boolean {
  if (!(slug in landingStores)) return false;
  if (process.env.VERCEL_ENV !== "production") return true;
  return productionLandingSlugSet.has(slug);
}

/**
 * /cita (sin tienda) no se publica. En producción responde 404, no redirige a Puerto:
 * un enlace genérico no debe abrir la reserva de una tienda ni el selector (Arona incluida).
 * Fuera de producción sí se ve, para revisar el formulario sin tienda preseleccionada.
 */
export function isCampaignIndexPublished(): boolean {
  return process.env.VERCEL_ENV !== "production";
}

/**
 * true cuando no queda ningún texto pendiente: ni [TEXTO COPYWRITER] ni datos "[… por confirmar]".
 * Un string vacío no cuenta como pendiente (no se enseña). Mientras sea false, la landing
 * responde 404 en producción (sí se ve en las previews de Vercel).
 */
export const campaignReady = Object.values(campaign.copy).every(
  (t) => t === "" || (!isCopyPlaceholder(t) && !isTbc(t)),
);
