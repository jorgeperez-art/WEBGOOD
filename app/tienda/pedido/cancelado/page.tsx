import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Pago cancelado",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center md:px-8">
      <h1 className="text-4xl font-extralight tracking-tight">Pago cancelado</h1>
      <p className="mt-6 text-acero">No se ha cobrado nada. Tu carrito sigue disponible por si quieres intentarlo de nuevo.</p>
      <Button href="/tienda/carrito" className="mt-10">
        Volver al carrito
      </Button>
    </div>
  );
}
