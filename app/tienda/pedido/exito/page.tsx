import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderConfirmation } from "@/components/tienda/OrderConfirmation";
import { lookupOrderSummary } from "@/lib/tienda/order-status";

export const metadata: Metadata = {
  title: "Estado del pedido",
  robots: { index: false, follow: false },
};

async function OrderStatus({ searchParams }: { searchParams: Promise<{ session_id?: string | string[] }> }) {
  const params = await searchParams;
  const sessionId = typeof params.session_id === "string" ? params.session_id : null;
  const summary = await lookupOrderSummary(sessionId);
  return <OrderConfirmation summary={summary} />;
}

export default function Page({ searchParams }: PageProps<"/tienda/pedido/exito">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-xl px-5 py-24 text-center md:px-8">
          <h1 className="text-4xl font-extralight tracking-tight">Confirmando pago</h1>
        </div>
      }
    >
      <OrderStatus searchParams={searchParams} />
    </Suspense>
  );
}
