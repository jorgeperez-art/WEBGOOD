import type { Metadata } from "next";
import { getShowcasePosts } from "@/lib/showcase/posts";
import { ShowcaseCard } from "@/components/showcase/ShowcaseCard";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Novedades: gafas recién llegadas",
  description: "Las monturas nuevas que van llegando a la tienda de goodview en Puerto de la Cruz. Ven a probártelas.",
  alternates: { canonical: "/novedades" },
};

export default async function Page() {
  const posts = await getShowcasePosts();

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
      <h1 className="text-4xl font-extralight tracking-tight md:text-5xl">Novedades</h1>
      <p className="mt-6 max-w-lg text-acero">
        Las gafas nuevas de la tienda de Puerto de la Cruz, tal y como las vemos al abrir la caja. Si alguna te gusta,
        pregúntanos por WhatsApp o ven a probártela.
      </p>

      {posts.length === 0 ? (
        <div className="mt-14 rounded-foto bg-papel px-6 py-14 text-center">
          <p className="text-lg font-light">Muy pronto, las primeras novedades.</p>
          <Button href="/#reservar" className="mt-8">
            Reservar cita
          </Button>
        </div>
      ) : (
        <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-x-8 lg:grid-cols-3">
          {posts.map((post, i) => (
            <ShowcaseCard key={post.id} post={post} priority={i < 2} />
          ))}
        </div>
      )}
    </div>
  );
}
