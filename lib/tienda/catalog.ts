import "server-only";
import { cacheLife } from "next/cache";
import { erpAdmin } from "./erp";
import { groupCatalog, findBySlug } from "./group";
import type { ProductRow, StoreProduct } from "./types";

const PUBLIC_COLUMNS =
  "id, sku, barcode, name, brand, model, color, material, size, category, is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id, web_visible, active, lens_sphere, lens_cylinder, lens_axis, lens_addition, lens_bc, lens_diameter";

const PUBLIC_COLUMNS_NO_FLAG =
  "id, sku, barcode, name, brand, model, color, material, size, category, is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id, active, lens_sphere, lens_cylinder, lens_axis, lens_addition, lens_bc, lens_diameter";

async function fetchRows(): Promise<ProductRow[]> {
  const db = erpAdmin();
  if (!db) return [];

  const first = await db.from("products").select(PUBLIC_COLUMNS).eq("active", true).gt("stock_qty", 0).gt("sale_price", 0);
  if (!first.error) {
    return ((first.data ?? []) as ProductRow[]).map((row) => ({ ...row, web_visible: row.web_visible ?? null }));
  }

  // Antes de aplicar la migración, web_visible aún no existe: se sigue la regla automática.
  if (/web_visible/i.test(first.error.message)) {
    const fallback = await db
      .from("products")
      .select(PUBLIC_COLUMNS_NO_FLAG)
      .eq("active", true)
      .gt("stock_qty", 0)
      .gt("sale_price", 0);
    if (fallback.error) {
      console.error("[tienda]", fallback.error.message);
      return [];
    }
    return ((fallback.data ?? []) as Omit<ProductRow, "web_visible">[]).map((row) => ({ ...row, web_visible: null }));
  }

  console.error("[tienda]", first.error.message);
  return [];
}

/** Catálogo agrupado. Se refresca cada minuto para reflejar el stock del ERP. */
export async function getCatalog(): Promise<StoreProduct[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  return groupCatalog(await fetchRows());
}

/** Lectura fresca para checkout y webhook: no usa la caché del catálogo. */
export async function getCatalogFresh(): Promise<StoreProduct[]> {
  return groupCatalog(await fetchRows());
}

export async function getProductBySlug(slug: string): Promise<StoreProduct | undefined> {
  return findBySlug(await getCatalog(), slug);
}

export async function getProductBySlugFresh(slug: string): Promise<StoreProduct | undefined> {
  return findBySlug(await getCatalogFresh(), slug);
}

export function catalogBrands(products: StoreProduct[]): string[] {
  return [...new Set(products.map((p) => p.brand?.trim()).filter((b): b is string => Boolean(b)))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
}
