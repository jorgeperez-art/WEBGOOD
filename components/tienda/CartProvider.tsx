"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { CartLine, StoreProduct } from "@/lib/tienda/types";

const STORAGE_KEY = "gv_tienda_carrito_v1";
const COUPON_KEY = "gv_tienda_cupon_v1";
const EMPTY: CartLine[] = [];

type CartContextValue = {
  lines: CartLine[];
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (slug: string, qty?: number, max?: number) => void;
  setQty: (slug: string, qty: number, max?: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  count: number;
  couponCode: string | null;
  setCouponCode: (code: string | null) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

let memory: CartLine[] = EMPTY;
let couponMemory: string | null | undefined;
let drawerOpen = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function parse(raw: string | null): CartLine[] {
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw) as CartLine[];
    if (!Array.isArray(parsed)) return EMPTY;
    const lines = parsed
      .filter((line) => line && typeof line.slug === "string" && Number.isInteger(line.qty) && line.qty > 0)
      .map((line) => ({ slug: line.slug, qty: Math.min(line.qty, 20) }));
    return lines.length ? lines : EMPTY;
  } catch {
    return EMPTY;
  }
}

function read(): CartLine[] {
  if (typeof window === "undefined") return EMPTY;
  if (memory === EMPTY) memory = parse(window.localStorage.getItem(STORAGE_KEY));
  return memory;
}

function readCoupon(): string | null {
  if (typeof window === "undefined") return null;
  if (couponMemory === undefined) {
    const raw = window.localStorage.getItem(COUPON_KEY)?.trim().toUpperCase() ?? "";
    couponMemory = raw || null;
  }
  return couponMemory;
}

function write(lines: CartLine[]) {
  memory = lines.length ? lines : EMPTY;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory === EMPTY ? [] : memory));
  } catch {
    /* almacenamiento no disponible */
  }
  emit();
}

function writeCoupon(code: string | null) {
  const next = code?.trim().toUpperCase() || null;
  couponMemory = next;
  try {
    if (next) window.localStorage.setItem(COUPON_KEY, next);
    else window.localStorage.removeItem(COUPON_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  const open = useSyncExternalStore(subscribe, () => drawerOpen, () => false);
  const couponCode = useSyncExternalStore(subscribe, readCoupon, () => null);

  const setOpen = useCallback((next: boolean) => {
    drawerOpen = next;
    emit();
  }, []);

  const add = useCallback((slug: string, qty = 1, max = 20) => {
    const current = read();
    const existing = current.find((line) => line.slug === slug);
    const nextQty = Math.min(max, (existing?.qty ?? 0) + qty);
    if (nextQty <= 0) return;
    write(
      existing
        ? current.map((line) => (line.slug === slug ? { ...line, qty: nextQty } : line))
        : [...current, { slug, qty: nextQty }],
    );
    drawerOpen = true;
    emit();
  }, []);

  const setQty = useCallback((slug: string, qty: number, max = 20) => {
    const next = Math.min(max, Math.max(0, qty));
    const current = read();
    write(next <= 0 ? current.filter((line) => line.slug !== slug) : current.map((line) => (line.slug === slug ? { ...line, qty: next } : line)));
  }, []);

  const remove = useCallback((slug: string) => {
    write(read().filter((line) => line.slug !== slug));
  }, []);

  const clear = useCallback(() => {
    write([]);
    writeCoupon(null);
  }, []);

  const setCouponCode = useCallback((code: string | null) => writeCoupon(code), []);

  const count = useMemo(() => lines.reduce((sum, line) => sum + line.qty, 0), [lines]);

  const value = useMemo(
    () => ({ lines, open, setOpen, add, setQty, remove, clear, count, couponCode, setCouponCode }),
    [lines, open, setOpen, add, setQty, remove, clear, count, couponCode, setCouponCode],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}

export function hydrateCart(lines: CartLine[], catalog: StoreProduct[]) {
  return lines
    .map((line) => {
      const product = catalog.find((item) => item.slug === line.slug);
      if (!product) return null;
      return { ...line, qty: Math.min(line.qty, product.stock), product };
    })
    .filter((line): line is NonNullable<typeof line> => line != null && line.qty > 0);
}
