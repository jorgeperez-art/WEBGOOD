import type { Metadata } from "next";
import { CartPageClient } from "@/components/tienda/CartPageClient";

export const metadata: Metadata = {
  title: "Carrito",
  description: "Revisa tu pedido de goodview, elige recogida o envío a Canarias y paga el precio final.",
  alternates: { canonical: "/tienda/carrito" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <div className="mx-auto max-w-[90rem] px-5 py-16 md:px-8 md:py-24 xl:px-10">
      <h1 className="text-4xl font-extralight tracking-tight md:text-5xl">Carrito</h1>
      <div className="mt-12">
        <CartPageClient />
      </div>
    </div>
  );
}
