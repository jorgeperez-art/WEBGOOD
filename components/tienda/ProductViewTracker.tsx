"use client";

import { useEffect } from "react";
import { trackStoreViewContent } from "@/lib/analytics/ads";

export function ProductViewTracker({
  product,
}: {
  product: { slug: string; title: string; priceCents: number; category: string | null };
}) {
  useEffect(() => {
    trackStoreViewContent(product);
    // El slug identifica la ficha; el resto de campos viajan en el evento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.slug]);
  return null;
}
