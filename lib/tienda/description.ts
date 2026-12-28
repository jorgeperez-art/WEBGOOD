import type { StoreProduct } from "./types";

const STORE_PLACES = "Puerto de la Cruz y Arona";

/** Texto SEO/GEO de la ficha: `web_description` si existe; si no, marca, modelo y disponibilidad. */
export function productDescription(
  product: Pick<StoreProduct, "title" | "brand" | "model" | "webDescription" | "branches" | "stock">,
): string {
  const fromErp = product.webDescription?.trim();
  if (fromErp) return fromErp;
  return factualProductDescription(product);
}

/** Fallback factual. No inventa materiales, medidas ni otras especificaciones. */
export function factualProductDescription(
  product: Pick<StoreProduct, "title" | "brand" | "model" | "branches" | "stock">,
): string {
  const identity = [product.brand?.trim(), product.model?.trim()].filter(Boolean).join(" ");
  const name = identity || product.title.trim() || "Este producto";
  const pickup = product.branches.filter((branch) => branch.pickup && branch.qty > 0).map((branch) => branch.name);
  const availability =
    pickup.length > 0
      ? `Disponible en GoodView Tenerife — ${pickup.join(" y ")}.`
      : `Disponible en GoodView Tenerife — ${STORE_PLACES}.`;
  return `${name}. ${availability}`;
}

/** Recorta la descripción para meta tags, sin cortar a mitad de palabra. */
export function metaDescription(text: string, max = 160): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= max) return compact;
  const sliced = compact.slice(0, max - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`;
}
