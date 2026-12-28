import Link from "next/link";
import { RayBanMetaNotice } from "@/components/tienda/RayBanMetaNotice";

/** Cláusula de devoluciones de Ray-Ban Meta para las páginas legales. */
export function RayBanMetaReturnsClause() {
  return (
    <section className="mt-12" aria-labelledby="rayban-meta-devoluciones">
      <h2 id="rayban-meta-devoluciones" className="text-2xl font-extralight tracking-tight">
        Devoluciones de Ray-Ban Meta
      </h2>
      <p className="mt-4 text-acero">
        Esta cláusula se aplica a todas las gafas Ray-Ban Meta, también cuando el catálogo las identifica por el modelo
        (RW4006, RW4008, RW4009, RW4010 u otras variantes del mismo producto).
      </p>
      <RayBanMetaNotice className="mt-6" />
      <p className="mt-4 text-sm text-acero">
        El mismo aviso aparece en la ficha de cada Ray-Ban Meta y en el carrito antes del pago.{" "}
        <Link href="/tienda" className="text-cobre underline decoration-arena underline-offset-4">
          Ver la tienda
        </Link>
      </p>
    </section>
  );
}
