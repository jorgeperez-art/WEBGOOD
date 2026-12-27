import type { Metadata } from "next";
import { CatalogView } from "@/components/tienda/CatalogView";
import { catalogBrands, getCatalog } from "@/lib/tienda/catalog";

export const metadata: Metadata = {
  title: "Tienda",
  description: "Gafas de sol y material de lentillas de goodview. Precio final, recogida en tienda o envío a Canarias.",
  alternates: { canonical: "/tienda" },
};

export default async function Page() {
  const products = await getCatalog();
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
      <h1 className="text-4xl font-extralight tracking-tight md:text-5xl">Tienda</h1>
      <p className="mt-6 max-w-xl text-acero">
        Gafas de sol y material de lentillas con el stock real de nuestras tiendas. El precio que ves es el precio final.
      </p>
      <div className="mt-12">
        <CatalogView products={products} brands={catalogBrands(products)} />
      </div>
    </div>
  );
}
