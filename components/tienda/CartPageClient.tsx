"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { trackStoreInitiateCheckout } from "@/lib/analytics/ads";
import { formatEuros } from "@/lib/tienda/money";
import type { Fulfillment, StoreProduct } from "@/lib/tienda/types";
import { whatsappUrl } from "@/components/ui/WhatsApp";
import { hydrateCart, useCart } from "./CartProvider";

const OPTIONS: { id: Fulfillment; label: string; hint: string }[] = [
  { id: "pickup_puerto", label: "Recogida en Puerto de la Cruz", hint: "Calle Blanco, 1 · Gratis" },
  { id: "pickup_arona", label: "Recogida en Arona", hint: "Av. Antonio Domínguez, 20 · Gratis" },
  { id: "shipping_canarias", label: "Envío a Canarias", hint: "Tarifa configurable" },
];

export function CartPageClient() {
  const { lines, setQty, remove, clear } = useCart();
  const [catalog, setCatalog] = useState<StoreProduct[]>([]);
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup_puerto");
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
  const subtotal = items.reduce((sum, item) => sum + item.product.priceCents * item.qty, 0);
  const shipping = fulfillment === "shipping_canarias" ? shippingCents : 0;
  const total = subtotal + shipping;
  const wa = whatsappUrl("Hola, quiero reservar un pedido de la tienda online de goodview.");

  async function pay() {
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
          fulfillment,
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
                <div className="h-24 w-20 shrink-0 overflow-hidden rounded-foto-sm bg-papel">
                  {item.product.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.product.cover} alt="" className="h-full w-full object-cover" />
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
        <fieldset className="mt-4 space-y-3">
          <legend className="sr-only">Forma de entrega</legend>
          {OPTIONS.map((option) => (
            <label key={option.id} className="flex cursor-pointer gap-3 text-sm">
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === option.id}
                onChange={() => setFulfillment(option.id)}
              />
              <span>
                <span className="block">{option.label}</span>
                <span className="text-acero">
                  {option.id === "shipping_canarias"
                    ? shippingCents === 0
                      ? "Gratis"
                      : formatEuros(shippingCents)
                    : option.hint}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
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
