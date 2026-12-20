/** Píxel de Meta de la cuenta publicitaria de Goodview (Jorge, 09/12/2026). */
export const DEFAULT_META_PIXEL_ID = "1943505056814682";

/**
 * ID del píxel. Acepta el nombre nuevo y el que ya está en Vercel.
 * Si ambos están vacíos, se usa el dataset vinculado a la cuenta.
 */
export function resolvePixelId(
  metaId = process.env.NEXT_PUBLIC_META_PIXEL_ID,
  adsId = process.env.NEXT_PUBLIC_ADS_PIXEL_ID,
): string {
  const fromMeta = metaId?.trim() ?? "";
  if (fromMeta) return fromMeta;
  const fromAds = adsId?.trim() ?? "";
  if (fromAds) return fromAds;
  return DEFAULT_META_PIXEL_ID;
}

export const ADS_PIXEL_ID = resolvePixelId();
