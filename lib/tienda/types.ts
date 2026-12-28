export const BRANCHES = [
  { slug: "puerto-de-la-cruz", name: "Puerto de la Cruz", pickup: true },
  { slug: "arona", name: "Arona", pickup: true },
  { slug: "almacen-central", name: "Almacén central", pickup: false },
] as const;

export type BranchSlug = (typeof BRANCHES)[number]["slug"];

export type Fulfillment = "pickup_puerto" | "pickup_arona" | "shipping_canarias";

export type CatalogFilter = "todo" | "sol" | "montura" | "lentillas";

export type ProductRow = {
  id: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  material: string | null;
  size: string | null;
  category: string | null;
  is_contact_lens: boolean | null;
  sale_price: number | string | null;
  stock_qty: number | null;
  image_url: string | null;
  image_urls: string[] | null;
  branch_id: string;
  web_visible: boolean | null;
  /** Descripción SEO/GEO. Puede faltar si la migración aún no está aplicada. */
  web_description?: string | null;
  active: boolean | null;
  lens_sphere: number | string | null;
  lens_cylinder: number | string | null;
  lens_axis: number | null;
  lens_addition: number | string | null;
  lens_bc: number | string | null;
  lens_diameter: number | string | null;
};

export type BranchStock = {
  slug: BranchSlug;
  name: string;
  qty: number;
  pickup: boolean;
};

export type StoreProduct = {
  /** Id de la fila principal del grupo en el ERP. */
  id: string;
  /** Ids de todas las filas visibles del grupo (varios almacenes). */
  ids: string[];
  slug: string;
  groupKey: string;
  title: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  size: string | null;
  category: string | null;
  isContactLens: boolean;
  /** Texto de `web_description` del ERP, o null si aún no hay. */
  webDescription: string | null;
  /** Descripción pública: `web_description` o fallback factual. */
  description: string;
  priceCents: number;
  stock: number;
  images: string[];
  cover: string | null;
  branches: BranchStock[];
  sku: string | null;
  barcode: string | null;
  lens: {
    sphere: string | null;
    cylinder: string | null;
    axis: number | null;
    addition: string | null;
    bc: string | null;
    diameter: string | null;
  } | null;
};

export type CartLine = {
  slug: string;
  qty: number;
};

export type CartItem = CartLine & {
  product: StoreProduct;
};
