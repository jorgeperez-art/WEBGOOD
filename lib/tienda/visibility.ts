import type { ProductRow } from "./types";

const AUTO_CATEGORIES = new Set(["sol", "montura", "lentilla", "liquido", "lentilla_color", "solucion"]);
const LENTILLAS_CATEGORIES = new Set(["lentilla", "liquido", "lentilla_color", "solucion"]);

/**
 * Qué filas de inventario salen en la tienda.
 * Nunca lentes oftálmicas. Accesorios solo con web_visible = true.
 * Monturas, sol y lentillas se auto-publican si cumplen stock, precio y visibilidad.
 */
export function isWebVisible(row: Pick<
  ProductRow,
  "active" | "stock_qty" | "sale_price" | "category" | "is_contact_lens" | "web_visible"
>): boolean {
  if (row.active !== true) return false;
  if ((row.stock_qty ?? 0) <= 0) return false;
  const price = typeof row.sale_price === "string" ? Number(row.sale_price) : (row.sale_price ?? 0);
  if (!Number.isFinite(price) || price <= 0) return false;
  if (row.category === "cristal") return false;
  if (row.web_visible === false) return false;
  if (row.web_visible === true) return true;
  if (row.category && AUTO_CATEGORIES.has(row.category)) return true;
  if (row.is_contact_lens === true) return true;
  return false;
}

export function catalogKind(product: {
  category: string | null;
  isContactLens: boolean;
}): "sol" | "montura" | "lentillas" | "otros" {
  if (product.category === "sol") return "sol";
  if (product.category === "montura") return "montura";
  if ((product.category && LENTILLAS_CATEGORIES.has(product.category)) || product.isContactLens) return "lentillas";
  return "otros";
}

export function isOpticalFrame(product: { category: string | null }): boolean {
  return product.category === "montura";
}
