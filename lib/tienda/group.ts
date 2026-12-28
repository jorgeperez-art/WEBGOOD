import { BRANCHES, type BranchSlug, type ProductRow, type StoreProduct } from "./types";
import { productDescription } from "./description";
import { eurosToCents } from "./money";
import { productSlugBase, productTitle } from "./slug";
import { isWebVisible } from "./visibility";

const branchById: Record<string, (typeof BRANCHES)[number]> = {
  "11111111-1111-4111-8111-111111111111": BRANCHES[0],
  "22222222-2222-4222-8222-222222222222": BRANCHES[1],
  "33333333-3333-4333-8333-333333333333": BRANCHES[2],
};

function norm(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** Misma referencia en varios almacenes: barcode, si no SKU, si no marca+modelo+color+talla. */
export function groupKey(row: Pick<ProductRow, "barcode" | "sku" | "brand" | "model" | "color" | "size">): string {
  const barcode = row.barcode?.trim();
  if (barcode) return `barcode:${barcode}`;
  const sku = row.sku?.trim();
  if (sku) return `sku:${sku}`;
  return `attrs:${norm(row.brand)}|${norm(row.model)}|${norm(row.color)}|${norm(row.size)}`;
}

function photoUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/** URLs de foto válidas: no vacías y sin solo espacios. */
export function imagesOf(row: Pick<ProductRow, "image_url" | "image_urls">): string[] {
  const fromArray = (row.image_urls ?? []).map(photoUrl).filter((url): url is string => Boolean(url));
  if (fromArray.length) return fromArray;
  const single = photoUrl(row.image_url);
  return single ? [single] : [];
}

export function hasCatalogPhoto(row: Pick<ProductRow, "image_url" | "image_urls">): boolean {
  return imagesOf(row).length > 0;
}

function webDescriptionOf(rows: ProductRow[]): string | null {
  for (const row of rows) {
    const text = row.web_description?.trim();
    if (text) return text;
  }
  return null;
}

function lensOf(row: ProductRow): StoreProduct["lens"] {
  if (!row.is_contact_lens && row.category !== "lentilla") return null;
  const str = (v: number | string | null) => (v == null || v === "" ? null : String(v));
  return {
    sphere: str(row.lens_sphere),
    cylinder: str(row.lens_cylinder),
    axis: row.lens_axis,
    addition: str(row.lens_addition),
    bc: str(row.lens_bc),
    diameter: str(row.lens_diameter),
  };
}

function branchMeta(branchId: string) {
  return branchById[branchId] ?? { slug: "almacen-central" as BranchSlug, name: "Almacén", pickup: false };
}

/** Agrupa filas por almacén en fichas únicas con stock sumado. */
export function groupCatalog(rows: ProductRow[]): StoreProduct[] {
  const visible = rows.filter(isWebVisible);
  const groups = new Map<string, ProductRow[]>();
  for (const row of visible) {
    const key = groupKey(row);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const usedSlugs = new Map<string, number>();
  const products: StoreProduct[] = [];

  for (const [key, list] of groups) {
    const primary = [...list].sort((a, b) => (b.stock_qty ?? 0) - (a.stock_qty ?? 0))[0];
    const stock = list.reduce((sum, row) => sum + Math.max(0, row.stock_qty ?? 0), 0);
    const prices = list.map((row) => eurosToCents(row.sale_price)).filter((c) => c > 0);
    const priceCents = prices.length ? Math.min(...prices) : 0;
    if (stock <= 0 || priceCents <= 0) continue;

    const images = [...new Set(list.flatMap(imagesOf))];
    // Sin foto en ninguna fila visible del grupo, la ficha no se publica.
    if (images.length === 0) continue;
    const branchQty = new Map<BranchSlug, number>();
    for (const row of list) {
      const meta = branchMeta(row.branch_id);
      branchQty.set(meta.slug, (branchQty.get(meta.slug) ?? 0) + Math.max(0, row.stock_qty ?? 0));
    }

    let slug = productSlugBase(primary);
    const seen = usedSlugs.get(slug) ?? 0;
    usedSlugs.set(slug, seen + 1);
    if (seen > 0) slug = `${slug}-${seen + 1}`;

    const title = productTitle(primary);
    const branches = BRANCHES.map((branch) => ({
      slug: branch.slug,
      name: branch.name,
      qty: branchQty.get(branch.slug) ?? 0,
      pickup: branch.pickup,
    }));
    const webDescription = webDescriptionOf(list);
    products.push({
      id: primary.id,
      ids: list.map((row) => row.id),
      slug,
      groupKey: key,
      title,
      brand: primary.brand,
      model: primary.model,
      color: primary.color,
      size: primary.size,
      category: primary.category,
      isContactLens: primary.is_contact_lens === true,
      webDescription,
      description: productDescription({
        title,
        brand: primary.brand,
        model: primary.model,
        webDescription,
        branches,
        stock,
      }),
      priceCents,
      stock,
      images,
      cover: images[0] ?? null,
      branches,
      sku: primary.sku,
      barcode: primary.barcode,
      lens: lensOf(primary),
    });
  }

  return products.sort((a, b) => a.title.localeCompare(b.title, "es"));
}

export function findBySlug(products: StoreProduct[], slug: string): StoreProduct | undefined {
  return products.find((product) => product.slug === slug);
}
