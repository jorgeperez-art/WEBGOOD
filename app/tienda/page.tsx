import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogView } from "@/components/tienda/CatalogView";
import { catalogBrands, getCatalog } from "@/lib/tienda/catalog";

export const metadata: Metadata = {
  title: "Tienda",
  description:
    "Gafas de sol, monturas y material de lentillas de goodview. Precio final, recogida en tienda o envío a Canarias.",
  alternates: { canonical: "/tienda" },
};

async function CatalogSection() {
  const products = await getCatalog();
  return <CatalogView products={products} brands={catalogBrands(products)} />;
}

export default function Page() {
  return (
    <div className="mx-auto max-w-[90rem] px-5 py-16 md:px-8 md:py-24 xl:px-10">
      <h1 className="text-4xl font-extralight tracking-tight md:text-5xl">Tienda</h1>
      <p className="mt-6 max-w-xl text-acero">
        Gafas de sol, monturas y material de lentillas con el stock real de nuestras tiendas. El precio que ves es el
        precio final.
      </p>
      <div className="mt-12">
        <Suspense fallback={<p className="text-acero">Cargando el catálogo…</p>}>
          <CatalogSection />
        </Suspense>
      </div>
    </div>
  );
}
