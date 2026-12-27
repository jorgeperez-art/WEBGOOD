"use client";

import { useState } from "react";
import { trackStoreAddToCart, trackStoreInitiateCheckout } from "@/lib/analytics/ads";
import { formatEuros } from "@/lib/tienda/money";
import type { StoreProduct } from "@/lib/tienda/types";
import { whatsappUrl } from "@/components/ui/WhatsApp";
import { useCart } from "./CartProvider";

export function ProductActions({ product, stripeReady }: { product: StoreProduct; stripeReady: boolean }) {
  const { add } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wa = whatsappUrl(`Hola, me interesa ${product.title} (${formatEuros(product.priceCents)}).`);

  async function buyNow() {
    setBusy(true);
    setError(null);
    trackStoreInitiateCheckout({ slugs: [product.slug], valueCents: product.priceCents, numItems: 1 });
    try {
      const response = await fetch("/api/tienda/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fulfillment: "pickup_puerto", items: [{ slug: product.slug, qty: 1 }] }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "No se ha podido abrir el pago.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("No se ha podido abrir el pago.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 space-y-3">
      {stripeReady ? (
        <button
          type="button"
          onClick={buyNow}
          disabled={busy}
          className="inline-flex w-full items-center justify-center rounded-full bg-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-papel hover:bg-tinta disabled:opacity-60"
        >
          {busy ? "Abriendo pago…" : "Comprar ahora"}
        </button>
      ) : (
        <div className="rounded-foto-sm border border-linea bg-papel px-5 py-4 text-sm text-acero">
          Pagos online en activación — reserva por WhatsApp mientras tanto
          {wa && (
            <a href={wa} target="_blank" rel="noopener" className="mt-3 block text-cobre underline decoration-arena underline-offset-4">
              Escribir por WhatsApp
            </a>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          add(product.slug, 1, product.stock);
          trackStoreAddToCart(product, 1);
        }}
        className="inline-flex w-full items-center justify-center rounded-full border border-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-cobre hover:bg-cobre hover:text-papel"
      >
        Añadir al carrito
      </button>
      {error && <p className="text-sm text-cobre">{error}</p>}
    </div>
  );
}
