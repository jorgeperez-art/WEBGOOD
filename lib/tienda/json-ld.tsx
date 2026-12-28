import { productJsonLd } from "./json-ld-data";
import type { StoreProduct } from "./types";

export function ProductJsonLd({ product }: { product: StoreProduct }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }}
    />
  );
}
