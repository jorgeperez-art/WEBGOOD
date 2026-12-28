"use client";

import { useEffect, useMemo, useState } from "react";
import { trackStoreAddToCart, trackStoreInitiateCheckout } from "@/lib/analytics/ads";
import {
  availableFulfillments,
  CANARIAS_SHIPPING_ONLY,
  preferredFulfillment,
} from "@/lib/tienda/checkout-rules";
import { formatEuros } from "@/lib/tienda/money";
import { isMetaSmartGlasses } from "@/lib/tienda/meta-glasses";
import { monturaProductActions } from "@/lib/tienda/montura";
import type { Fulfillment, StoreProduct } from "@/lib/tienda/types";
import { Button } from "@/components/ui/Button";
import { whatsappUrl } from "@/components/ui/WhatsApp";
import { useCart } from "./CartProvider";
import { FulfillmentFields, shippingReady } from "./FulfillmentFields";
import { MetaSmartGlassesNotice } from "./MetaSmartGlassesNotice";

export function ProductActions({ product, stripeReady }: { product: StoreProduct; stripeReady: boolean }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup_puerto");
  const [postalCode, setPostalCode] = useState("");
  const [shippingCents, setShippingCents] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wa = whatsappUrl(`Hola, me interesa ${product.title} (${formatEuros(product.priceCents)}).`);
  const maxQty = Math.max(1, product.stock);
  const available = useMemo(
    () => availableFulfillments([{ qty, branches: product.branches }]),
    [qty, product.branches],
  );
  const selectedFulfillment = preferredFulfillment(fulfillment, available);
  const metaGlasses = isMetaSmartGlasses(product);
  const monturaActions = monturaProductActions(product);

  useEffect(() => {
    fetch("/api/tienda/checkout")
      .then((response) => response.json())
      .then((data: { shippingCents?: number }) => setShippingCents(data.shippingCents ?? 0))
      .catch(() => undefined);
  }, []);

  async function buyNow() {
    if (!shippingReady(selectedFulfillment, postalCode)) {
      setError(CANARIAS_SHIPPING_ONLY);
      return;
    }
    setBusy(true);
    setError(null);
    trackStoreInitiateCheckout({
      slugs: [product.slug],
      valueCents: product.priceCents * qty,
      numItems: qty,
    });
    try {
      const response = await fetch("/api/tienda/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fulfillment: selectedFulfillment,
          postalCode: selectedFulfillment === "shipping_canarias" ? postalCode : undefined,
          items: [{ slug: product.slug, qty }],
        }),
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
    <div className="mt-8 space-y-4">
      <div>
        <label htmlFor="cantidad-ficha" className="text-sm">
          Cantidad
        </label>
        <input
          id="cantidad-ficha"
          type="number"
          min={1}
          max={maxQty}
          value={qty}
          onChange={(event) => setQty(Math.min(maxQty, Math.max(1, Number(event.target.value) || 1)))}
          className="mt-2 w-20 rounded-full border border-linea px-3 py-2 text-center"
        />
      </div>
      <FulfillmentFields
        fulfillment={selectedFulfillment}
        available={available}
        postalCode={postalCode}
        shippingCents={shippingCents}
        onFulfillment={setFulfillment}
        onPostalCode={setPostalCode}
      />
      {metaGlasses && <MetaSmartGlassesNotice />}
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
          add(product.slug, qty, product.stock);
          trackStoreAddToCart(product, qty);
        }}
        className="inline-flex w-full items-center justify-center rounded-full border border-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-cobre hover:bg-cobre hover:text-papel"
      >
        Añadir al carrito
      </button>
      {monturaActions.bookingHref && monturaActions.bookingLabel && (
        <Button href={monturaActions.bookingHref} variant="line" className="w-full">
          {monturaActions.bookingLabel}
        </Button>
      )}
      {error && <p className="text-sm text-cobre">{error}</p>}
    </div>
  );
}
