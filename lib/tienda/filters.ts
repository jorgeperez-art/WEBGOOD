import { brandsMatch } from "./brand";
import type { CatalogFilter, StoreProduct } from "./types";
import { catalogKind } from "./visibility";

export const CATALOG_FILTERS: { id: CatalogFilter; label: string }[] = [
  { id: "sol", label: "Gafas de sol" },
  { id: "montura", label: "Monturas" },
  { id: "lentillas", label: "Lentillas y líquidos" },
  { id: "todo", label: "Todo" },
];

const FILTER_IDS = new Set<CatalogFilter>(CATALOG_FILTERS.map((item) => item.id));

export function isCatalogFilter(value: string | null | undefined): value is CatalogFilter {
  return Boolean(value && FILTER_IDS.has(value as CatalogFilter));
}

/**
 * `/tienda` sin marca ni categoría abre en Gafas de sol.
 * Un enlace de marca (`/tienda?marca=...`) muestra todo el stock de esa marca.
 */
export function defaultCatalogFilter(input: { marca?: string | null; categoria?: string | null } = {}): CatalogFilter {
  const categoria = input.categoria?.trim().toLowerCase() ?? "";
  if (isCatalogFilter(categoria)) return categoria;
  if (input.marca?.trim()) return "todo";
  return "sol";
}

export function productMatchesCatalogFilter(
  product: Pick<StoreProduct, "category" | "isContactLens">,
  filter: CatalogFilter,
): boolean {
  if (filter === "todo") return true;
  return catalogKind(product) === filter;
}

export function filterCatalogProducts(
  products: StoreProduct[],
  opts: { filter: CatalogFilter; marca?: string | null; query?: string | null },
): StoreProduct[] {
  const marca = opts.marca?.trim() ?? "";
  const q = opts.query?.trim().toLowerCase() ?? "";
  return products.filter((product) => {
    if (marca && !brandsMatch(product.brand, marca)) return false;
    if (!productMatchesCatalogFilter(product, opts.filter)) return false;
    if (!q) return true;
    return [product.title, product.brand, product.model, product.color, product.sku]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q));
  });
}
