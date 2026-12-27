"use client";

import { useCart } from "./CartProvider";

export function CartButton() {
  const { count, setOpen } = useCart();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="relative text-[0.75rem] font-medium uppercase tracking-[0.16em] text-tinta hover:text-cobre"
      aria-label={count ? `Carrito, ${count} artículos` : "Carrito"}
    >
      Carrito
      {count > 0 && (
        <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cobre px-1 text-[0.65rem] text-papel">
          {count}
        </span>
      )}
    </button>
  );
}
