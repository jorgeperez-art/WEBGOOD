import "server-only";
import { cacheLife } from "next/cache";
import { erpAdmin } from "./erp";
import { groupCatalog, findBySlug } from "./group";
import { collectPagedRows } from "./paginate";
import { isMissingSchemaName } from "./schema-error";
import type { ProductRow, StoreProduct } from "./types";

const PUBLIC_COLUMNS =
  "id, sku, barcode, name, brand, model, color, material, size, category, is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id, web_visible, web_description, active, lens_sphere, lens_cylinder, lens_axis, lens_addition, lens_bc, lens_diameter";

const PUBLIC_COLUMNS_NO_DESCRIPTION =
  "id, sku, barcode, name, brand, model, color, material, size, category, is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id, web_visible, active, lens_sphere, lens_cylinder, lens_axis, lens_addition, lens_bc, lens_diameter";

const PUBLIC_COLUMNS_NO_FLAG =
  "id, sku, barcode, name, brand, model, color, material, size, category, is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id, active, lens_sphere, lens_cylinder, lens_axis, lens_addition, lens_bc, lens_diameter";

type CatalogRow = ProductRow;

function withCatalogDefaults(row: Partial<CatalogRow> & Pick<CatalogRow, "id" | "name" | "branch_id">): CatalogRow {
  return {
    sku: null,
    barcode: null,
    brand: null,
    model: null,
    color: null,
    material: null,
    size: null,
    category: null,
    is_contact_lens: null,
    sale_price: null,
    stock_qty: null,
    image_url: null,
    image_urls: null,
    active: null,
    lens_sphere: null,
    lens_cylinder: null,
    lens_axis: null,
    lens_addition: null,
    lens_bc: null,
    lens_diameter: null,
    ...row,
    web_visible: row.web_visible ?? null,
    web_description: row.web_description ?? null,
  };
}

async function selectCatalog(
  table: "web_catalog_products" | "products",
  columns: string,
): Promise<{ rows: CatalogRow[] | null; error: string | null }> {
  const db = erpAdmin();
  if (!db) return { rows: [], error: null };

  const result = await collectPagedRows<CatalogRow>(async (from, to) => {
    const page =
      table === "products"
        ? await db
            .from(table)
            .select(columns)
            .eq("active", true)
            .gt("stock_qty", 0)
            .gt("sale_price", 0)
            .order("id")
            .range(from, to)
        : await db.from(table).select(columns).order("id").range(from, to);
    return {
      data: (page.data ?? null) as CatalogRow[] | null,
      error: page.error,
    };
  });
  if (result.error) return { rows: null, error: result.error.message };
  return { rows: (result.data ?? []).map(withCatalogDefaults), error: null };
}

async function fetchRows(): Promise<ProductRow[]> {
  const db = erpAdmin();
  if (!db) return [];

  const attempts: { table: "web_catalog_products" | "products"; columns: string }[] = [
    { table: "web_catalog_products", columns: PUBLIC_COLUMNS },
    { table: "web_catalog_products", columns: PUBLIC_COLUMNS_NO_DESCRIPTION },
    { table: "products", columns: PUBLIC_COLUMNS },
    { table: "products", columns: PUBLIC_COLUMNS_NO_DESCRIPTION },
    { table: "products", columns: PUBLIC_COLUMNS_NO_FLAG },
  ];

  let lastError: string | null = null;
  for (const attempt of attempts) {
    const result = await selectCatalog(attempt.table, attempt.columns);
    if (result.rows) return result.rows;
    lastError = result.error;
    const missingView = isMissingSchemaName(lastError ?? undefined, "web_catalog_products");
    const missingDescription = isMissingSchemaName(lastError ?? undefined, "web_description");
    const missingFlag = isMissingSchemaName(lastError ?? undefined, "web_visible");
    if (attempt.table === "web_catalog_products" && (missingView || missingDescription)) continue;
    if (attempt.table === "products" && (missingDescription || missingFlag)) continue;
    break;
  }

  if (lastError) console.error("[tienda]", lastError);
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
