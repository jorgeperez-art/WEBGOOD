export type RayBanMetaFields = {
  brand?: string | null;
  title?: string | null;
  model?: string | null;
  name?: string | null;
  sku?: string | null;
};

/** Modelos Ray-Ban Meta citados en catálogo y en la política de devolución. */
export const RAYBAN_META_MODELS = ["RW4006", "RW4008", "RW4009", "RW4010"] as const;

export const RAYBAN_META_NOTICE_TITLE = "Ray-Ban Meta: no se admiten devoluciones una vez abierta la caja";

export const RAYBAN_META_NOTICE =
  "No se admiten devoluciones nunca una vez abierta la caja, ni en compra online ni en tienda física. El cliente debe asegurarse antes de abrir la caja de que son las gafas que pidió, comprobando modelo, calibre y cristales.";

function compactKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function fieldValues(product: RayBanMetaFields): string[] {
  return [product.brand, product.title, product.model, product.name, product.sku].filter(
    (value): value is string => Boolean(value?.trim()),
  );
}

function hasMetaModelCode(value: string): boolean {
  const compact = compactKey(value).toUpperCase();
  return RAYBAN_META_MODELS.some((model) => compact.includes(model));
}

/**
 * Detecta Ray-Ban Meta por marca, título, modelo, nombre o SKU.
 * Acepta variantes como "Ray-Ban Meta", "RAY BAN META" y los códigos RW4006–RW4010.
 */
export function isRayBanMetaProduct(product: RayBanMetaFields): boolean {
  const fields = fieldValues(product);
  if (fields.length === 0) return false;
  if (compactKey(fields.join(" ")).includes("raybanmeta")) return true;
  return fields.some(hasMetaModelCode);
}

export function cartIncludesRayBanMeta(products: readonly RayBanMetaFields[]): boolean {
  return products.some(isRayBanMetaProduct);
}
