"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatEuros } from "@/lib/tienda/money";
import { cartIncludesMetaSmartGlasses } from "@/lib/tienda/meta-glasses";
import type { StoreProduct } from "@/lib/tienda/types";
import { hydrateCart, useCart } from "./CartProvider";
import { CouponFields, type AppliedCoupon } from "./CouponFields";
import { MetaSmartGlassesNotice } from "./MetaSmartGlassesNotice";

export function CartDrawer() {
  const { lines, open, setOpen, setQty, remove } = useCart();
  const [catalog, setCatalog] = useState<StoreProduct[]>([]);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/tienda/catalogo")
      .then((res) => res.json())
      .then((data: { products?: StoreProduct[] }) => setCatalog(data.products ?? []))
      .catch(() => setCatalog([]));
  }, [open, lines]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;
  const items = hydrateCart(lines, catalog);
  const subtotal = items.reduce((sum, item) => sum + item.product.priceCents * item.qty, 0);
  const discountCents = coupon ? Math.round(coupon.discountAmount * 100) : 0;
  const total = Math.max(0, subtotal - discountCents);
  const metaGlasses = cartIncludesMetaSmartGlasses(items.map((item) => item.product));

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" className="absolute inset-0 bg-tinta/40" aria-label="Cerrar carrito" onClick={() => setOpen(false)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="carrito-titulo"
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-papel shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-linea px-5 py-4">
          <h2 id="carrito-titulo" className="text-lg font-light">
            Carrito
          </h2>
          <button type="button" onClick={() => setOpen(false)} className="text-sm uppercase tracking-[0.14em] text-acero hover:text-cobre">
            Cerrar
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <p className="text-acero">Tu carrito está vacío.</p>
          ) : (
            <ul className="space-y-5">
              {items.map((item) => (
                <li key={item.slug} className="flex gap-4">
                  <div className="relative h-16 w-[5.5rem] shrink-0 overflow-hidden rounded-foto-sm bg-white p-1.5">
                    {item.product.cover && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.product.cover} alt="" className="h-full w-full object-contain" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/tienda/${item.slug}`} className="font-light hover:text-cobre" onClick={() => setOpen(false)}>
                      {item.product.title}
                    </Link>
                    <p className="mt-1 text-sm text-acero">{formatEuros(item.product.priceCents)}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <label className="sr-only" htmlFor={`qty-${item.slug}`}>
                        Cantidad
                      </label>
                      <input
                        id={`qty-${item.slug}`}
                        type="number"
                        min={1}
                        max={item.product.stock}
                        value={item.qty}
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
        <div className="border-t border-linea px-5 py-4">
          {items.length > 0 && <CouponFields items={items} shippingCents={0} onQuote={setCoupon} />}
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatEuros(subtotal)}</dd>
            </div>
            {coupon && discountCents > 0 && (
              <div className="flex justify-between text-cobre">
                <dt>Descuento ({coupon.code})</dt>
                <dd>−{formatEuros(discountCents)}</dd>
              </div>
            )}
            <div className="flex justify-between font-medium">
              <dt>Total</dt>
              <dd>{formatEuros(total)}</dd>
            </div>
          </dl>
          <p className="mt-1 text-xs text-acero">Precio final. Sin IGIC añadido.</p>
          {metaGlasses && <MetaSmartGlassesNotice className="mt-4" />}
          <Link
            href="/tienda/carrito"
            onClick={() => setOpen(false)}
            className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-papel hover:bg-tinta"
          >
            Ver carrito y pagar
          </Link>
        </div>
      </aside>
    </div>
  );
}
