import Image from "next/image";
import Link from "next/link";
import { formatEuros } from "@/lib/tienda/money";
import type { StoreProduct } from "@/lib/tienda/types";

export function ProductCard({ product, priority = false }: { product: StoreProduct; priority?: boolean }) {
  const pickup = product.branches.filter((branch) => branch.pickup && branch.qty > 0);
  return (
    <article className="flex min-w-0 flex-col">
      <Link href={`/tienda/${product.slug}`} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-foto-sm bg-white md:rounded-foto">
          {product.cover ? (
            <div className="absolute inset-0 p-3 sm:p-5">
              <div className="relative h-full w-full">
                <Image
                  src={product.cover}
                  alt={product.title}
                  fill
                  priority={priority}
                  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="object-contain transition duration-500 group-hover:scale-[1.02]"
                />
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-acero">Sin foto</div>
          )}
        </div>
        <h2 className="mt-3 line-clamp-2 text-sm font-light leading-snug text-balance sm:mt-4 sm:text-base md:text-lg">
          {product.title}
        </h2>
      </Link>
      <p className="mt-1 text-sm text-cobre sm:text-base">{formatEuros(product.priceCents)}</p>
      <p className="mt-1 text-[0.7rem] leading-snug text-acero sm:text-xs md:text-sm">
        {product.stock} {product.stock === 1 ? "unidad disponible" : "unidades disponibles"}
        {pickup.length > 0 ? (
          <span className="mt-0.5 block sm:mt-0 sm:inline">
            <span className="hidden sm:inline"> · </span>
            Recogida en {pickup.map((b) => b.name).join(" y ")}
          </span>
        ) : null}
      </p>
    </article>
  );
}
