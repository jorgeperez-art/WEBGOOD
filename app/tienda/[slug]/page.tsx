import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductActions } from "@/components/tienda/ProductActions";
import { ProductGallery } from "@/components/tienda/ProductGallery";
import { ProductViewTracker } from "@/components/tienda/ProductViewTracker";
import { MetaSmartGlassesNotice } from "@/components/tienda/MetaSmartGlassesNotice";
import { getCatalog, getProductBySlug } from "@/lib/tienda/catalog";
import { metaDescription } from "@/lib/tienda/description";
import { ProductJsonLd } from "@/lib/tienda/json-ld";
import { formatEuros, stripeConfigured } from "@/lib/tienda/money";
import { isMetaSmartGlasses } from "@/lib/tienda/meta-glasses";
import { isMontura, MONTURA_PRICE_NOTE, PVP_TAX_NOTE } from "@/lib/tienda/montura";

export async function generateStaticParams() {
  const products = await getCatalog();
  // Cache Components exige al menos un parámetro. Si el catálogo está vacío, esta ficha da 404.
  if (products.length === 0) return [{ slug: "catalogo" }];
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tienda/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  const image = product.cover ?? undefined;
  const description = metaDescription(product.description);
  return {
    title: product.title,
    description,
    alternates: { canonical: `/tienda/${product.slug}` },
    openGraph: {
      title: product.title,
      description,
      url: `/tienda/${product.slug}`,
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: product.title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function Page({ params }: PageProps<"/tienda/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const pickup = product.branches.filter((branch) => branch.qty > 0);
  const montura = isMontura(product);

  return (
    <div className="mx-auto grid max-w-[90rem] gap-6 px-5 py-8 md:grid-cols-2 md:gap-10 md:px-8 md:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20 xl:px-10">
      <ProductJsonLd product={product} />
      <ProductViewTracker
        product={{ slug: product.slug, title: product.title, priceCents: product.priceCents, category: product.category }}
      />
      <div className="lg:col-span-7">
        <ProductGallery images={product.images} title={product.title} />
      </div>
      <div className="lg:col-span-5">
        <p className="text-xs uppercase tracking-[0.16em] text-acero">{product.brand ?? "goodview"}</p>
        <h1 className="mt-2 text-3xl font-extralight tracking-tight md:text-4xl">{product.title}</h1>
        <p className="mt-3 text-2xl text-cobre md:mt-4">
          {montura ? `PVP ${formatEuros(product.priceCents)}` : formatEuros(product.priceCents)}
        </p>
        <p className="mt-1 text-sm text-acero">{montura ? PVP_TAX_NOTE : "Precio final. Sin IGIC añadido."}</p>
        {montura && <p className="mt-2 max-w-prose text-sm text-acero">{MONTURA_PRICE_NOTE}</p>}
        {isMetaSmartGlasses(product) && <MetaSmartGlassesNotice className="mt-6" />}
        <p className="mt-6 max-w-prose whitespace-pre-line text-acero">{product.description}</p>
        <dl className="mt-6 space-y-2 text-sm md:mt-8">
          {product.model && (
            <div className="flex gap-3">
              <dt className="w-28 text-acero">Modelo</dt>
              <dd>{product.model}</dd>
            </div>
          )}
          {product.color && (
            <div className="flex gap-3">
              <dt className="w-28 text-acero">Color</dt>
              <dd>{product.color}</dd>
            </div>
          )}
          {product.size && (
            <div className="flex gap-3">
              <dt className="w-28 text-acero">Calibre / talla</dt>
              <dd>{product.size}</dd>
            </div>
          )}
          <div className="flex gap-3">
            <dt className="w-28 text-acero">Disponibilidad</dt>
            <dd>
              {product.stock} {product.stock === 1 ? "unidad" : "unidades"}
              {pickup.length > 0 && (
                <span className="mt-1 block text-acero">
                  {pickup.map((branch) => `${branch.name}: ${branch.qty}`).join(" · ")}
                </span>
              )}
            </dd>
          </div>
        </dl>
        {product.lens && (
          <p className="mt-4 text-sm text-acero">
            {[
              product.lens.sphere && `Esfera ${product.lens.sphere}`,
              product.lens.cylinder && `Cilindro ${product.lens.cylinder}`,
              product.lens.bc && `BC ${product.lens.bc}`,
              product.lens.diameter && `Ø ${product.lens.diameter}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <ProductActions product={product} stripeReady={stripeConfigured()} />
      </div>
    </div>
  );
}
