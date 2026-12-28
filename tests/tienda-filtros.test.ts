import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CATALOG_FILTERS,
  defaultCatalogFilter,
  filterCatalogProducts,
} from "../lib/tienda/filters";
import type { StoreProduct } from "../lib/tienda/types";

function product(partial: Partial<StoreProduct> & Pick<StoreProduct, "slug" | "category">): StoreProduct {
  return {
    id: partial.slug,
    ids: [partial.slug],
    groupKey: `sku:${partial.slug}`,
    title: partial.title ?? partial.slug,
    brand: partial.brand ?? "Ray-Ban",
    model: partial.model ?? "RB2140",
    color: "901",
    size: "52",
    isContactLens: false,
    webDescription: null,
    description: "Ficha",
    priceCents: 12000,
    stock: 1,
    images: ["https://example.com/a.webp"],
    cover: "https://example.com/a.webp",
    branches: [
      { slug: "puerto-de-la-cruz", name: "Puerto de la Cruz", qty: 1, pickup: true },
      { slug: "arona", name: "Arona", qty: 0, pickup: true },
      { slug: "almacen-central", name: "Almacén central", qty: 0, pickup: false },
    ],
    sku: partial.slug,
    barcode: null,
    lens: null,
    ...partial,
  };
}

const catalog = [
  product({ slug: "sol-rb", category: "sol", brand: "Ray-Ban", title: "Ray-Ban RB2140" }),
  product({ slug: "montura-rb", category: "montura", brand: "Ray-Ban", title: "Ray-Ban RX5228" }),
  product({ slug: "lentilla-acuvue", category: "lentilla", brand: "Acuvue", title: "Acuvue Oasys" }),
  product({ slug: "sol-oakley", category: "sol", brand: "Oakley", title: "Oakley Holbrook" }),
];

describe("filtro por defecto de /tienda", () => {
  it("abre Gafas de sol cuando no hay categoría ni marca", () => {
    assert.equal(defaultCatalogFilter(), "sol");
    assert.equal(defaultCatalogFilter({}), "sol");
    assert.equal(defaultCatalogFilter({ marca: "", categoria: "" }), "sol");
    assert.deepEqual(
      CATALOG_FILTERS.map((item) => item.label),
      ["Gafas de sol", "Monturas", "Lentillas y líquidos", "Todo"],
    );
  });

  it("en /tienda sin parámetros solo muestra gafas de sol", () => {
    const visible = filterCatalogProducts(catalog, { filter: defaultCatalogFilter() });
    assert.deepEqual(
      visible.map((item) => item.slug),
      ["sol-rb", "sol-oakley"],
    );
  });

  it("Todo sigue disponible para ver el catálogo completo", () => {
    const visible = filterCatalogProducts(catalog, { filter: "todo" });
    assert.equal(visible.length, catalog.length);
  });

  it("un enlace de marca muestra todos los productos en stock de esa marca", () => {
    const filter = defaultCatalogFilter({ marca: "Ray-Ban" });
    assert.equal(filter, "todo");
    const visible = filterCatalogProducts(catalog, { filter, brand: "Ray-Ban" });
    assert.deepEqual(
      visible.map((item) => item.slug),
      ["sol-rb", "montura-rb"],
    );
  });

  it("respeta un parámetro de categoría explícito", () => {
    assert.equal(defaultCatalogFilter({ categoria: "montura" }), "montura");
    assert.equal(defaultCatalogFilter({ marca: "Ray-Ban", categoria: "sol" }), "sol");
  });
});
