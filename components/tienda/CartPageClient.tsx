"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { trackStoreInitiateCheckout } from "@/lib/analytics/ads";
import {
  availableFulfillments,
  CANARIAS_SHIPPING_ONLY,
  preferredFulfillment,
} from "@/lib/tienda/checkout-rules";
import { formatEuros } from "@/lib/tienda/money";
import { cartIncludesMetaSmartGlasses } from "@/lib/tienda/meta-glasses";
import type { Fulfillment, StoreProduct } from "@/lib/tienda/types";
import { whatsappUrl } from "@/components/ui/WhatsApp";
import { hydrateCart, useCart } from "./CartProvider";
import { FulfillmentFields, shippingReady } from "./FulfillmentFields";
import { MetaSmartGlassesNotice } from "./MetaSmartGlassesNotice";

export function CartPageClient() {
  const { lines, setQty, remove, clear } = useCart();
  const [catalog, setCatalog] = useState<StoreProduct[]>([]);
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup_puerto");
  const [postalCode, setPostalCode] = useState("");
  const [stripeReady, setStripeReady] = useState(false);
  const [shippingCents, setShippingCents] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/tienda/catalogo").then((r) => r.json()), fetch("/api/tienda/checkout").then((r) => r.json())])
      .then(([catalogData, checkoutData]: [{ products?: StoreProduct[] }, { stripe?: boolean; shippingCents?: number }]) => {
        setCatalog(catalogData.products ?? []);
        setStripeReady(Boolean(checkoutData.stripe));
        setShippingCents(checkoutData.shippingCents ?? 0);
      })
      .catch(() => undefined);
  }, []);

  const items = useMemo(() => hydrateCart(lines, catalog), [lines, catalog]);
  const available = useMemo(
    () => availableFulfillments(items.map((item) => ({ qty: item.qty, branches: item.product.branches }))),
    [items],
  );
  const selectedFulfillment = preferredFulfillment(fulfillment, available);
  const metaGlasses = cartIncludesMetaSmartGlasses(items.map((item) => item.product));
  const subtotal = items.reduce((sum, item) => sum + item.product.priceCents * item.qty, 0);
  const shipping = selectedFulfillment === "shipping_canarias" ? shippingCents : 0;
  const total = subtotal + shipping;
  const wa = whatsappUrl("Hola, quiero reservar un pedido de la tienda online de goodview.");

  async function pay() {
    if (!shippingReady(selectedFulfillment, postalCode)) {
      setError(CANARIAS_SHIPPING_ONLY);
      return;
    }
    setBusy(true);
    setError(null);
    trackStoreInitiateCheckout({
      slugs: items.map((item) => item.slug),
      valueCents: total,
      numItems: items.reduce((sum, item) => sum + item.qty, 0),
    });
    try {
      const response = await fetch("/api/tienda/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fulfillment: selectedFulfillment,
          postalCode: selectedFulfillment === "shipping_canarias" ? postalCode : undefined,
          items: items.map((item) => ({ slug: item.slug, qty: item.qty })),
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
    <div className="grid gap-12 lg:grid-cols-[1fr_20rem]">
      <div>
        {items.length === 0 ? (
          <p className="text-acero">
            Tu carrito está vacío.{" "}
            <Link href="/tienda" className="text-cobre underline decoration-arena underline-offset-4">
              Ver la tienda
            </Link>
          </p>
        ) : (
          <ul className="space-y-6">
            {items.map((item) => (
              <li key={item.slug} className="flex gap-4 border-b border-linea pb-6">
                <div className="relative h-[4.5rem] w-24 shrink-0 overflow-hidden rounded-foto-sm bg-white p-1.5">
                  {item.product.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.product.cover} alt="" className="h-full w-full object-contain" />
                  )}
                </div>
                <div className="flex-1">
                  <Link href={`/tienda/${item.slug}`} className="font-light hover:text-cobre">
                    {item.product.title}
                  </Link>
                  <p className="mt-1 text-sm">{formatEuros(item.product.priceCents)}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <input
                      type="number"
                      min={1}
                      max={item.product.stock}
                      value={item.qty}
                      aria-label={`Cantidad de ${item.product.title}`}
                      onChange={(event) => setQty(item.slug, Number(event.target.value), item.product.stock)}
                      className="w-16 rounded-full border border-linea px-2 py-1 text-center"
                    />
                    <button type="button" className="text-xs uppercase tracking-[0.12em] text-acero hover:text-cobre" onClick={() => remove(item.slug)}>
                      Quitar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <aside className="h-fit rounded-foto bg-papel p-6">
        <h2 className="text-lg font-light">Entrega</h2>
        <div className="mt-4">
          <FulfillmentFields
            fulfillment={selectedFulfillment}
            available={available}
            postalCode={postalCode}
            shippingCents={shippingCents}
            onFulfillment={setFulfillment}
            onPostalCode={setPostalCode}
          />
        </div>
        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>Productos</dt>
            <dd>{formatEuros(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Entrega</dt>
            <dd>{shipping === 0 ? "Gratis" : formatEuros(shipping)}</dd>
          </div>
          <div className="flex justify-between font-medium">
            <dt>Total final</dt>
            <dd>{formatEuros(total)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-acero">Precio final. Goodview no suma IGIC ni IVA.</p>
        {metaGlasses && <MetaSmartGlassesNotice className="mt-4" />}
        {stripeReady ? (
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={pay}
            className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-papel hover:bg-tinta disabled:opacity-60"
          >
            {busy ? "Abriendo pago…" : "Pagar"}
          </button>
        ) : (
          <div className="mt-6 rounded-foto-sm border border-linea px-4 py-4 text-sm text-acero">
            Pagos online en activación — reserva por WhatsApp mientras tanto
            {wa && (
              <a href={wa} target="_blank" rel="noopener" className="mt-3 block text-cobre underline decoration-arena underline-offset-4">
                Escribir por WhatsApp
              </a>
            )}
          </div>
        )}
        {error && <p className="mt-3 text-sm text-cobre">{error}</p>}
        {items.length > 0 && (
          <button type="button" onClick={clear} className="mt-4 text-xs uppercase tracking-[0.12em] text-acero hover:text-cobre">
            Vaciar carrito
          </button>
        )}
      </aside>
    </div>
  );
}
