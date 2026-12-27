import type { Metadata } from "next";
import { Suspense } from "react";
import { SuccessSession } from "@/components/tienda/SuccessSession";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Pedido confirmado",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center md:px-8">
      <Suspense fallback={null}>
        <SuccessSession />
      </Suspense>
      <h1 className="text-4xl font-extralight tracking-tight">Pedido confirmado</h1>
      <p className="mt-6 text-acero">
        Gracias. Te escribiremos para preparar la recogida o el envío. El precio cobrado es el precio final.
      </p>
      <Button href="/tienda" className="mt-10">
        Seguir mirando
      </Button>
    </div>
  );
}
