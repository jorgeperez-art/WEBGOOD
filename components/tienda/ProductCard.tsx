import Image from "next/image";
import Link from "next/link";
import { FRAME_CARD_TAX_NOTE, frameIdentity, isOpticalFrame } from "@/lib/tienda/frame";
import { formatEuros } from "@/lib/tienda/money";
import type { StoreProduct } from "@/lib/tienda/types";

export function ProductCard({ product, priority = false }: { product: StoreProduct; priority?: boolean }) {
  const pickup = product.branches.filter((branch) => branch.pickup && branch.qty > 0);
  const frame = isOpticalFrame(product);
  return (
    <article className="flex min-w-0 flex-col">
      <Link href={`/tienda/${product.slug}`} className="group block">
        <div className="relative aspect-[16/10] overflow-hidden rounded-foto-sm bg-white md:rounded-foto">
          {product.cover ? (
            <div className="absolute inset-0 p-4 sm:p-5 xl:p-6">
              <div className="relative h-full w-full">
                <Image
                  src={product.cover}
                  alt={product.title}
                  fill
                  priority={priority}
                  sizes="(min-width: 1280px) 18vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  className="object-contain"
                />
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-acero">Sin foto</div>
          )}
        </div>
        {frame && (
          <p className="mt-3 text-[0.7rem] uppercase tracking-[0.14em] text-acero sm:text-xs">{frameIdentity(product)}</p>
        )}
        <h2
          className={`${frame ? "mt-1" : "mt-3"} line-clamp-2 text-sm font-light leading-snug text-balance sm:mt-3.5 sm:text-[0.95rem] xl:text-base`}
        >
          {product.title}
        </h2>
      </Link>
      {product.webDescription && (
        <p className="mt-2 line-clamp-2 text-sm text-acero">{product.webDescription}</p>
      )}
      <p className="mt-1 text-sm text-cobre">
        {frame ? `PVP ${formatEuros(product.priceCents)}` : formatEuros(product.priceCents)}
      </p>
      {frame && <p className="mt-0.5 text-[0.7rem] leading-snug text-acero sm:text-xs">{FRAME_CARD_TAX_NOTE}</p>}
      <p className="mt-1 text-[0.7rem] leading-snug text-acero sm:text-xs">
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
