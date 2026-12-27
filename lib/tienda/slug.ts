export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function productTitle(row: {
  brand: string | null;
  model: string | null;
  name: string;
  color: string | null;
  size: string | null;
}): string {
  const head = [row.brand, row.model].filter(Boolean).join(" ").trim();
  const base = head || row.name;
  const extra = [row.color, row.size].filter(Boolean).join(" · ");
  return extra ? `${base} · ${extra}` : base;
}

export function productSlugBase(row: {
  brand: string | null;
  model: string | null;
  name: string;
  color: string | null;
  size: string | null;
  sku: string | null;
}): string {
  const fromAttrs = slugify([row.brand, row.model, row.color, row.size].filter(Boolean).join(" "));
  if (fromAttrs) return fromAttrs;
  if (row.sku) return slugify(row.sku) || "producto";
  return slugify(row.name) || "producto";
}
