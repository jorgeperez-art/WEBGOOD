/** Clave comparable: ignora mayúsculas, acentos, espacios y guiones. */
export function normalizeBrandKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function brandsMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a?.trim() || !b?.trim()) return false;
  return normalizeBrandKey(a) === normalizeBrandKey(b);
}

/** Elige el nombre de catálogo que coincide con el parámetro, o deja el texto pedido. */
export function resolveBrandFilter(requested: string, available: readonly string[]): string {
  const trimmed = requested.trim();
  if (!trimmed) return "";
  return available.find((brand) => brandsMatch(brand, trimmed)) ?? trimmed;
}

export function storeBrandHref(brand: string): string {
  return `/tienda?marca=${encodeURIComponent(brand)}`;
}
