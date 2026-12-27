import Image from "next/image";
import Link from "next/link";
import { formatEuros } from "@/lib/tienda/money";
import type { StoreProduct } from "@/lib/tienda/types";

export function ProductCard({ product, priority = false }: { product: StoreProduct; priority?: boolean }) {
  const pickup = product.branches.filter((branch) => branch.pickup && branch.qty > 0);
  return (
    <article className="flex flex-col">
      <Link href={`/tienda/${product.slug}`} className="group block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-foto-sm bg-papel md:rounded-foto">
          {product.cover ? (
            <Image
              src={product.cover}
              alt={product.title}
              fill
              priority={priority}
              sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
              className="object-cover transition duration-500 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-acero">Sin foto</div>
          )}
        </div>
        <h2 className="mt-4 text-lg font-light text-balance">{product.title}</h2>
      </Link>
      <p className="mt-1 text-cobre">{formatEuros(product.priceCents)}</p>
      <p className="mt-1 text-sm text-acero">
        {product.stock} {product.stock === 1 ? "unidad disponible" : "unidades disponibles"}
        {pickup.length > 0 ? ` · Recogida en ${pickup.map((b) => b.name).join(" y ")}` : ""}
      </p>
    </article>
  );
}
