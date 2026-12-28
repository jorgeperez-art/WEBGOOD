import Link from "next/link";
import { MetaSmartGlassesNotice } from "@/components/tienda/MetaSmartGlassesNotice";

/** Cláusula de devoluciones de las gafas inteligentes Meta. */
export function MetaSmartGlassesReturnsClause() {
  return (
    <section className="mt-12" aria-labelledby="meta-glasses-devoluciones">
      <h2 id="meta-glasses-devoluciones" className="text-2xl font-extralight tracking-tight">
        Devoluciones de gafas inteligentes Meta
      </h2>
      <p className="mt-4 text-acero">
        Esta cláusula se aplica a todas las gafas inteligentes Meta, es decir Ray-Ban Meta y Oakley Meta, también cuando
        el catálogo las identifica por la referencia (0RW401, RW401, 0OW800, OW800 u otras variantes del mismo producto).
      </p>
      <MetaSmartGlassesNotice className="mt-6" />
      <p className="mt-4 text-sm text-acero">
        El mismo aviso aparece en la ficha de cada gafa inteligente Meta y en el carrito antes del pago.{" "}
        <Link href="/tienda" className="text-cobre underline decoration-arena underline-offset-4">
          Ver la tienda
        </Link>
      </p>
    </section>
  );
}
