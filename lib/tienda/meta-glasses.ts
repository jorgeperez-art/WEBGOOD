export type MetaGlassesFields = {
  brand?: string | null;
  title?: string | null;
  model?: string | null;
  name?: string | null;
  sku?: string | null;
  barcode?: string | null;
};

/**
 * Prefijos de referencia de las gafas inteligentes Meta.
 * Ray-Ban Meta: 0RW401* / RW401*. Oakley Meta: 0OW800* / OW800*.
 * RW4006–RW4010 se mantienen porque el catálogo también las identifica así.
 */
export const META_GLASSES_REFERENCE_PREFIXES = ["0RW401", "RW401", "0OW800", "OW800"] as const;

export const RAYBAN_META_MODELS = ["RW4006", "RW4008", "RW4009", "RW4010"] as const;

export const META_GLASSES_NOTICE_TITLE =
  "Gafas inteligentes Meta (Ray-Ban Meta y Oakley Meta): no se admiten devoluciones una vez abierta la caja";

export const META_GLASSES_NOTICE =
  "No se admiten devoluciones nunca una vez abierta la caja, ni online ni en tienda. El cliente debe comprobar modelo, calibre y lentes antes de desprecintar.";

function compactKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function fieldValues(product: MetaGlassesFields): string[] {
  return [product.brand, product.title, product.model, product.name, product.sku, product.barcode].filter(
    (value): value is string => Boolean(value?.trim()),
  );
}

function hasMetaReference(value: string): boolean {
  const compact = compactKey(value).toUpperCase();
  if (META_GLASSES_REFERENCE_PREFIXES.some((prefix) => compact.includes(prefix))) return true;
  return RAYBAN_META_MODELS.some((model) => compact.includes(model));
}

/**
 * Detecta gafas inteligentes Meta: Ray-Ban Meta y Oakley Meta.
 * Mira marca, título, modelo, nombre, SKU y código de barras.
 */
export function isMetaSmartGlasses(product: MetaGlassesFields): boolean {
  const fields = fieldValues(product);
  if (fields.length === 0) return false;
  const joined = compactKey(fields.join(" "));
  if (joined.includes("raybanmeta") || joined.includes("oakleymeta")) return true;
  return fields.some(hasMetaReference);
}

export function cartIncludesMetaSmartGlasses(products: readonly MetaGlassesFields[]): boolean {
  return products.some(isMetaSmartGlasses);
}
