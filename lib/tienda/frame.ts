import type { StoreProduct } from "./types";
import { isOpticalFrame } from "./visibility";

export const FRAME_PRICE_NOTE =
  "El PVP corresponde a la montura sola. Se puede graduar en nuestras ópticas de Puerto de la Cruz y Arona.";

export const FRAME_CARD_TAX_NOTE = "PVP. 0 % IGIC/IVA, régimen minorista Canarias.";

export function frameIdentity(product: Pick<StoreProduct, "brand" | "model" | "title">): string {
  return [product.brand?.trim(), product.model?.trim()].filter(Boolean).join(" ") || product.title;
}

/** Reserva en la home, con motivo y referencia de la montura para el formulario. */
export function frameGraduationHref(
  product: Pick<StoreProduct, "brand" | "model" | "title" | "sku" | "slug">,
): string {
  const params = new URLSearchParams();
  params.set("motivo", "Gafas y lentes");
  params.set("modelo", frameIdentity(product));
  if (product.sku?.trim()) params.set("ref", product.sku.trim());
  params.set("montura", product.slug);
  return `/?${params.toString()}#reservar`;
}

export { isOpticalFrame };
