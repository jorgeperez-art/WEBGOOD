"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { formatEuros } from "@/lib/tienda/money";
import type { CartItem } from "@/lib/tienda/types";
import { useCart } from "./CartProvider";

export type AppliedCoupon = {
  code: string;
  discountAmount: number;
  eligibleSubtotal: number;
  finalTotal: number;
};

type ValidateResponse = {
  valid?: boolean;
  error?: string;
  coupon?: { code: string };
  discountAmount?: number;
  eligibleSubtotal?: number;
  finalTotal?: number;
};

function itemsPayload(items: CartItem[]) {
  return items.map((item) => ({ id: item.product.id, slug: item.slug, qty: item.qty }));
}

async function validateCoupon(code: string, items: CartItem[]): Promise<ValidateResponse & { ok: boolean }> {
  const response = await fetch("/api/coupons/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, items: itemsPayload(items) }),
  });
  const data = (await response.json()) as ValidateResponse;
  return { ...data, ok: response.ok };
}

function quoteFrom(data: ValidateResponse, fallbackCode: string): AppliedCoupon | null {
  if (!data.valid || data.discountAmount == null || data.finalTotal == null) return null;
  return {
    code: data.coupon?.code ?? fallbackCode,
    discountAmount: data.discountAmount,
    eligibleSubtotal: data.eligibleSubtotal ?? 0,
    finalTotal: data.finalTotal,
  };
}

export function CouponFields({
  items,
  shippingCents,
  onQuote,
}: {
  items: CartItem[];
  shippingCents: number;
  onQuote: (quote: AppliedCoupon | null) => void;
}) {
  const { couponCode, setCouponCode } = useCart();
  const inputId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<AppliedCoupon | null>(null);

  const fingerprint = useMemo(
    () => items.map((item) => `${item.slug}:${item.qty}:${item.product.priceCents}`).join("|"),
    [items],
  );
  const inputValue = draft ?? couponCode ?? "";
  const showApplied = Boolean(couponCode && applied && applied.code === couponCode);

  useEffect(() => {
    if (!couponCode || items.length === 0) {
      onQuote(null);
      return;
    }

    let cancelled = false;
    validateCoupon(couponCode, items)
      .then((data) => {
        if (cancelled) return;
        const quote = data.ok ? quoteFrom(data, couponCode) : null;
        if (!quote) {
          setApplied(null);
          setError(data.error ?? "No se ha podido aplicar el cupón.");
          onQuote(null);
          return;
        }
        setApplied(quote);
        setError(null);
        onQuote(quote);
      })
      .catch(() => {
        if (cancelled) return;
        setApplied(null);
        setError("No se ha podido validar el cupón.");
        onQuote(null);
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });

    return () => {
      cancelled = true;
    };
    // fingerprint captura cambios de cantidad o productos; onQuote es estable en el padre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponCode, fingerprint, items.length]);

  async function apply() {
    const code = inputValue.trim();
    if (!code) {
      setError("Escribe un código promocional.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await validateCoupon(code, items);
      const quote = data.ok ? quoteFrom(data, code.toUpperCase()) : null;
      if (!quote) {
        setApplied(null);
        setCouponCode(null);
        onQuote(null);
        setError(data.error ?? "No se ha podido aplicar el cupón.");
        return;
      }
      setApplied(quote);
      setDraft(null);
      setCouponCode(quote.code);
      onQuote(quote);
    } catch {
      setError("No se ha podido validar el cupón.");
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    setDraft("");
    setApplied(null);
    setError(null);
    setCouponCode(null);
    onQuote(null);
  }

  const discountCents = applied ? Math.round(applied.discountAmount * 100) : 0;

  return (
    <div className="mt-6">
      <label htmlFor={inputId} className="block text-sm">
        Código promocional
      </label>
      {showApplied && applied ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-foto-sm border border-linea bg-niebla px-4 py-2 text-sm">
          <span className="min-w-0">
            <span className="block truncate">{applied.code}</span>
            <span className="text-acero">−{formatEuros(discountCents)}</span>
          </span>
          <button type="button" onClick={remove} className="shrink-0 text-xs uppercase tracking-[0.12em] text-acero hover:text-cobre">
            Quitar
          </button>
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <input
            id={inputId}
            value={inputValue}
            onChange={(event) => setDraft(event.target.value.toUpperCase())}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void apply();
              }
            }}
            autoComplete="off"
            spellCheck={false}
            placeholder="CÓDIGO"
            disabled={busy || items.length === 0}
            className="min-w-0 flex-1 rounded-full border border-linea bg-papel px-4 py-2 text-sm uppercase tracking-[0.08em]"
          />
          <button
            type="button"
            onClick={() => void apply()}
            disabled={busy || items.length === 0}
            className="shrink-0 rounded-full bg-cobre px-4 py-2 text-[0.75rem] font-medium uppercase tracking-[0.14em] text-papel hover:bg-tinta disabled:opacity-60"
          >
            {busy ? "…" : "Aplicar"}
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-cobre">{error}</p>}
      {showApplied && !error && <p className="mt-2 text-sm text-salvia">Cupón {applied?.code} aplicado.</p>}
      {shippingCents > 0 && showApplied && (
        <p className="mt-1 text-xs text-acero">El descuento se aplica a los productos. El envío se suma después.</p>
      )}
    </div>
  );
}

export function CartTotals({
  subtotalCents,
  shippingCents,
  coupon,
}: {
  subtotalCents: number;
  shippingCents: number;
  coupon: AppliedCoupon | null;
}) {
  const discountCents = coupon ? Math.round(coupon.discountAmount * 100) : 0;
  const total = Math.max(0, subtotalCents - discountCents) + shippingCents;
  return (
    <dl className="mt-6 space-y-2 text-sm">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd>{formatEuros(subtotalCents)}</dd>
      </div>
      {coupon && discountCents > 0 && (
        <div className="flex justify-between text-cobre">
          <dt>Descuento ({coupon.code})</dt>
          <dd>−{formatEuros(discountCents)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt>Entrega</dt>
        <dd>{shippingCents === 0 ? "Gratis" : formatEuros(shippingCents)}</dd>
      </div>
      <div className="flex justify-between font-medium">
        <dt>Total</dt>
        <dd>{formatEuros(total)}</dd>
      </div>
    </dl>
  );
}
