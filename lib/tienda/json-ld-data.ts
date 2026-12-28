import { addressLine, isTbc, phoneInternational, site, stores } from "@/content/site";
import { gtinFromBarcode } from "./gtin";
import type { StoreProduct } from "./types";

const sellerId = () => `${site.url}/#centro-optico`;

const areaServed = [
  { "@type": "AdministrativeArea", name: "Canarias" },
  { "@type": "AdministrativeArea", name: "Tenerife" },
];

function storeNode(store: (typeof stores)[number]) {
  const { address, phone, email } = store;
  return {
    "@type": ["LocalBusiness", "Optician"],
    "@id": `${site.url}/#tienda-${store.id}`,
    name: `GoodView Centro Óptico · ${store.name}`,
    url: site.url,
    parentOrganization: { "@id": sellerId() },
    ...(phoneInternational(phone) ? { telephone: phoneInternational(phone) } : {}),
    ...(isTbc(email) ? {} : { email }),
    address: {
      "@type": "PostalAddress",
      ...(isTbc(address.street) ? {} : { streetAddress: address.street }),
      ...(isTbc(address.postalCode) ? {} : { postalCode: address.postalCode }),
      addressLocality: address.city,
      addressRegion: address.region,
      addressCountry: address.country,
    },
    areaServed,
  };
}

function sellerNode() {
  return {
    "@type": ["LocalBusiness", "Optician"],
    "@id": sellerId(),
    name: "GoodView Centro Óptico",
    legalName: site.legal.name,
    url: site.url,
    taxID: site.legal.cif,
    areaServed,
    location: stores.map((store) => ({ "@id": `${site.url}/#tienda-${store.id}` })),
    description: `Centro óptico en Tenerife — ${stores.map((store) => store.name).join(" y ")}. ${addressLine(stores[0])}.`,
  };
}

/** Product + Offer + LocalBusiness para SEO y GEO. */
export function productJsonLd(product: StoreProduct) {
  const url = `${site.url}/tienda/${product.slug}`;
  const gtin = gtinFromBarcode(product.barcode);
  const price = (product.priceCents / 100).toFixed(2);
  const productNode: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${url}#producto`,
    name: product.title,
    description: product.description,
    sku: product.sku ?? product.slug,
    url,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    image: product.images.length > 0 ? product.images : undefined,
    color: product.color ?? undefined,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EUR",
      price,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price,
        priceCurrency: "EUR",
        valueAddedTaxIncluded: true,
      },
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": sellerId() },
      areaServed,
      availableAtOrFrom: stores.map((store) => ({ "@id": `${site.url}/#tienda-${store.id}` })),
    },
  };
  if (gtin) {
    productNode.gtin = gtin;
    if (gtin.length === 13) productNode.gtin13 = gtin;
  }

  return {
    "@context": "https://schema.org",
    "@graph": [productNode, sellerNode(), ...stores.map(storeNode)],
  };
}
