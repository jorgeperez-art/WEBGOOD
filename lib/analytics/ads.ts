/** Meta Pixel. Si no hay NEXT_PUBLIC_ADS_PIXEL_ID o la persona no ha aceptado, estas funciones no hacen nada. */
export const ADS_PIXEL_ID = process.env.NEXT_PUBLIC_ADS_PIXEL_ID?.trim() ?? "";

type Fbq = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: Fbq;
  }
}

/**
 * Cita solicitada con éxito (evento estándar "Schedule" de Meta). Sin datos personales:
 * solo la tienda, para poder separar Puerto y Arona en el Administrador de anuncios.
 */
export function trackBookingConversion(storeName: string) {
  if (!ADS_PIXEL_ID || typeof window === "undefined") return;
  window.fbq?.("track", "Schedule", { content_category: storeName });
}
