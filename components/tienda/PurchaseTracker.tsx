"use client";

import { useEffect } from "react";
import { trackStorePurchase } from "@/lib/analytics/ads";
import { getConsent } from "@/lib/analytics/consent";
import { useCart } from "./CartProvider";

export function PurchaseTracker({ sessionId }: { sessionId: string | null }) {
  const { clear } = useCart();

  useEffect(() => {
    if (!sessionId) return;
    fetch(`/api/tienda/pedido?session_id=${encodeURIComponent(sessionId)}`)
      .then((res) => res.json())
      .then((data: { paid?: boolean; status?: string; eventId?: string; slugs?: string[]; totalCents?: number }) => {
        if (data.status !== "paid" || !data.eventId) return;
        trackStorePurchase({
          slugs: data.slugs ?? [],
          valueCents: data.totalCents ?? 0,
          eventId: data.eventId,
        });
        if (getConsent() === "granted") {
          void fetch("/api/tienda/capi-purchase", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              sessionId,
              marketingConsent: "granted",
            }),
          });
        }
        clear();
      })
      .catch(() => undefined);
  }, [sessionId, clear]);

  return null;
}
