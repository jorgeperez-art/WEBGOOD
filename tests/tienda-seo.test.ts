import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { factualProductDescription, metaDescription, productDescription } from "../lib/tienda/description";
import { gtinFromBarcode } from "../lib/tienda/gtin";
import { productJsonLd } from "../lib/tienda/json-ld-data";
import { isMissingSchemaName } from "../lib/tienda/schema-error";
import type { StoreProduct } from "../lib/tienda/types";

function product(partial: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    ids: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
    slug: "ray-ban-rb2140",
    groupKey: "sku:RB2140",
    title: "Ray-Ban RB2140 · 901 · 52",
    brand: "Ray-Ban",
    model: "RB2140",
    color: "901",
    size: "52",
    category: "sol",
    isContactLens: false,
    webDescription: null,
    description: "Ray-Ban RB2140. Disponible en GoodView Tenerife — Puerto de la Cruz y Arona.",
    priceCents: 12000,
    stock: 2,
    images: ["https://example.com/a.webp", "https://example.com/b.webp"],
    cover: "https://example.com/a.webp",
    branches: [
      { slug: "puerto-de-la-cruz", name: "Puerto de la Cruz", qty: 1, pickup: true },
      { slug: "arona", name: "Arona", qty: 1, pickup: true },
      { slug: "almacen-central", name: "Almacén central", qty: 0, pickup: false },
    ],
    sku: "RB2140",
    barcode: "4006381333931",
    lens: null,
    ...partial,
  };
}

describe("descripción SEO/GEO", () => {
  it("usa web_description si existe", () => {
    assert.equal(
      productDescription(product({ webDescription: "  Texto único de la gafa.  " })),
      "Texto único de la gafa.",
    );
  });

  it("el fallback solo usa marca, modelo y disponibilidad", () => {
    const text = factualProductDescription(product());
    assert.equal(text, "Ray-Ban RB2140. Disponible en GoodView Tenerife — Puerto de la Cruz y Arona.");
    assert.doesNotMatch(text, /acetato|polariz|UV/i);
  });

  it("recorta la meta description sin partir la última palabra", () => {
    const long = "Gafa de sol Ray-Ban disponible en goodview Tenerife con recogida en Puerto de la Cruz y envío a Canarias para uso diario.";
    const meta = metaDescription(long, 80);
    assert.ok(meta.endsWith("…"));
    assert.ok(meta.length <= 80);
  });
});

describe("GTIN", () => {
  it("acepta un EAN-13 válido", () => {
    assert.equal(gtinFromBarcode("4006381333931"), "4006381333931");
  });

  it("rechaza un código incompleto o con checksum malo", () => {
    assert.equal(gtinFromBarcode("123"), null);
    assert.equal(gtinFromBarcode("4006381333932"), null);
    assert.equal(gtinFromBarcode(null), null);
  });
});

describe("JSON-LD de producto", () => {
  it("incluye Product, Offer y LocalBusiness con precio final e IGIC incluido", () => {
    const data = productJsonLd(product());
    const graph = data["@graph"] as Record<string, unknown>[];
    const node = graph.find((item) => item["@type"] === "Product") as Record<string, unknown>;
    const offer = node.offers as Record<string, unknown>;
    const seller = graph.find((item) => item["@id"] === "https://goodview.es/#centro-optico") as Record<string, unknown>;

    assert.equal(node.name, "Ray-Ban RB2140 · 901 · 52");
    assert.equal(node.sku, "RB2140");
    assert.equal(node.gtin13, "4006381333931");
    assert.deepEqual(node.image, ["https://example.com/a.webp", "https://example.com/b.webp"]);
    assert.equal(offer.priceCurrency, "EUR");
    assert.equal(offer.price, "120.00");
    assert.equal(offer.availability, "https://schema.org/InStock");
    assert.equal(offer.itemCondition, "https://schema.org/NewCondition");
    assert.equal(seller.name, "GoodView Centro Óptico");
    assert.equal(seller.legalName, "Holding Of Business Goodviews S.L.");
    assert.ok(graph.some((item) => Array.isArray(item["@type"]) && (item["@type"] as string[]).includes("LocalBusiness")));
  });
});

describe("errores de esquema", () => {
  it("detecta si falta web_description o la vista", () => {
    assert.equal(isMissingSchemaName("column web_catalog_products.web_description does not exist", "web_description"), true);
    assert.equal(isMissingSchemaName("Could not find the table 'public.web_catalog_products'", "web_catalog_products"), true);
    assert.equal(isMissingSchemaName("permission denied", "web_description"), false);
  });
});
