import "server-only";
import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";

/**
 * Escaparate: gafas nuevas que el equipo publica desde el ERP (sección Escaparate).
 * Viven en la tabla `showcase_posts` del Supabase de goodview-erp. Solo se muestran
 * las publicadas; el precio nunca, salvo la etiqueta de promoción.
 */
export type ShowcasePost = {
  id: string;
  imageUrl: string;
  width: number | null;
  height: number | null;
  brand: string | null;
  model: string | null;
  description: string;
  promoLabel: string | null;
  createdAt: string;
};

type Row = {
  id: string;
  image_url: string;
  image_width: number | null;
  image_height: number | null;
  brand: string | null;
  model: string | null;
  description: string | null;
  promo_label: string | null;
  created_at: string;
};

/** Últimas gafas publicadas. Se refresca cada minuto: lo que se publica en el ERP sale enseguida. */
export async function getShowcasePosts(limit = 60): Promise<ShowcasePost[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  const url = process.env.ERP_SUPABASE_URL?.trim();
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return [];

  const { data, error } = await createClient(url, key, { auth: { persistSession: false } })
    .from("showcase_posts")
    .select("id, image_url, image_width, image_height, brand, model, description, promo_label, created_at")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    // Antes de correr el SQL del escaparate la tabla no existe: la web sigue sin la sección.
    console.error("[escaparate]", error.message);
    return [];
  }
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    imageUrl: r.image_url,
    width: r.image_width,
    height: r.image_height,
    brand: r.brand,
    model: r.model,
    description: r.description ?? "",
    promoLabel: r.promo_label,
    createdAt: r.created_at,
  }));
}

/** "Ray-Ban RB2140", o "Montura nueva" si no hay marca ni modelo. */
export function postTitle(p: Pick<ShowcasePost, "brand" | "model">) {
  return [p.brand, p.model].filter(Boolean).join(" ") || "Montura nueva";
}
