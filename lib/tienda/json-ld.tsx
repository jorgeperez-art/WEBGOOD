import { site } from "@/content/site";
import type { StoreProduct } from "./types";

export function ProductJsonLd({ product }: { product: StoreProduct }) {
  const url = `${site.url}/tienda/${product.slug}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    sku: product.sku ?? product.slug,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    image: product.images,
    color: product.color ?? undefined,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EUR",
      price: (product.priceCents / 100).toFixed(2),
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: site.legal.name },
    },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
