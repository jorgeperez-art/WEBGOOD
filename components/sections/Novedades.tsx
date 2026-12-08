import Image from "next/image";
import Link from "next/link";
import { getShowcasePosts, postTitle } from "@/lib/showcase/posts";
import { PromoBadge } from "@/components/showcase/PromoBadge";
import { Button } from "@/components/ui/Button";

/** Portada: las últimas gafas del escaparate. No aparece mientras no haya ninguna. */
export async function Novedades() {
  const posts = (await getShowcasePosts(6)).slice(0, 6);
  if (posts.length === 0) return null;

  return (
    <section id="novedades" aria-labelledby="novedades-titulo" className="border-t border-linea">
      <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-28">
        <div className="grid gap-6 md:grid-cols-2 md:items-end">
          <h2 id="novedades-titulo" className="text-3xl font-extralight tracking-tight md:text-4xl">
            Recién llegadas a Puerto de la Cruz
          </h2>
          <p className="max-w-md text-acero md:justify-self-end">
            Las monturas nuevas de la tienda de Puerto de la Cruz. Ven a probártelas o pregúntanos por ellas.
          </p>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6">
          {posts.map((post) => {
            const title = postTitle(post);
            return (
              <li key={post.id}>
                <Link href={`/novedades#gafa-${post.id}`} className="group block">
                  <div className="relative aspect-square overflow-hidden rounded-foto-sm md:rounded-foto">
                    <Image
                      src={post.imageUrl}
                      alt={`Gafas ${title}`}
                      fill
                      sizes="(min-width: 768px) 33vw, 50vw"
                      className="object-cover transition-transform duration-700 ease-suave group-hover:scale-[1.03]"
                    />
                    {post.promoLabel && <PromoBadge label={post.promoLabel} className="left-2 top-2 px-2.5 text-[0.625rem] md:left-3 md:top-3 md:text-[0.75rem]" />}
                  </div>
                  <p className="mt-3 truncate text-sm font-normal group-hover:text-cobre md:text-base">{title}</p>
                </Link>
              </li>
            );
          })}
        </ul>
        <Button href="/novedades" variant="line" className="mt-12">
          Ver todas las novedades
        </Button>
      </div>
    </section>
  );
}
