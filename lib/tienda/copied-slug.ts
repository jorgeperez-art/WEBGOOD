/** Caracteres que se pegan al copiar un slug desde Markdown, chat o un anuncio. */
const LEADING_STRAY = /^[\s`'"]+/;
const TRAILING_STRAY = /[\s`'".,;:)\]}]+$/;

function decodeSlugParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Quita comillas, backticks, espacios y puntuación accidental al inicio o al final. */
export function sanitizeCopiedProductSlug(raw: string): string {
  return decodeSlugParam(raw).replace(LEADING_STRAY, "").replace(TRAILING_STRAY, "");
}

/**
 * Si `/tienda/[slug]` trae caracteres pegados por copia, devuelve la ruta limpia
 * con la query original. Si el slug ya está limpio o queda vacío, no redirige.
 */
export function tiendaCopiedSlugRedirectPath(pathname: string, search: string): string | null {
  if (!pathname.startsWith("/tienda/")) return null;

  const rawSlug = pathname.slice("/tienda/".length);
  if (!rawSlug || rawSlug.includes("/")) return null;

  const decoded = decodeSlugParam(rawSlug);
  const cleaned = sanitizeCopiedProductSlug(rawSlug);
  if (!cleaned || cleaned === decoded) return null;

  return `/tienda/${encodeURIComponent(cleaned)}${search}`;
}
