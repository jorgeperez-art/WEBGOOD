import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FrameGraduationButton, FramePriceNote } from "../components/tienda/FrameGraduation";
import { ProductActions } from "../components/tienda/ProductActions";
import { ProductCard } from "../components/tienda/ProductCard";
import { CartProvider } from "../components/tienda/CartProvider";
import { bookingNotesFromSearch, bookingReasonFromSearch } from "../lib/booking/query";
import { site } from "../content/site";
import { CATALOG_FILTERS, defaultCatalogFilter, filterCatalogProducts } from "../lib/tienda/filters";
import { FRAME_PRICE_NOTE, frameGraduationHref } from "../lib/tienda/frame";
import { groupCatalog } from "../lib/tienda/group";
import type { ProductRow, StoreProduct } from "../lib/tienda/types";
import { isWebVisible } from "../lib/tienda/visibility";

const PHOTO = "https://example.supabase.co/storage/v1/object/public/productos/montura.jpg";

function row(partial: Partial<ProductRow> & Pick<ProductRow, "id" | "branch_id">): ProductRow {
  return {
    sku: null,
    barcode: null,
    name: "Producto",
    brand: "Ray-Ban",
    model: "RB5228",
    color: "2000",
    material: null,
    size: "53",
    category: "montura",
    is_contact_lens: false,
    sale_price: 145,
    stock_qty: 1,
    image_url: PHOTO,
    image_urls: [],
    web_visible: null,
    web_description: null,
    active: true,
    lens_sphere: null,
    lens_cylinder: null,
    lens_axis: null,
    lens_addition: null,
    lens_bc: null,
    lens_diameter: null,
    ...partial,
  };
}

function product(partial: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    ids: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
    slug: "ray-ban-rb5228",
    groupKey: "sku:RB5228",
    title: "Ray-Ban RB5228 · 2000 · 53",
    brand: "Ray-Ban",
    model: "RB5228",
    color: "2000",
    size: "53",
    category: "montura",
    isContactLens: false,
    webDescription: null,
    description: "Ray-Ban RB5228. Disponible en GoodView Tenerife — Puerto de la Cruz y Arona.",
    priceCents: 14500,
    stock: 2,
    images: [PHOTO],
    cover: PHOTO,
    branches: [
      { slug: "puerto-de-la-cruz", name: "Puerto de la Cruz", qty: 1, pickup: true },
      { slug: "arona", name: "Arona", qty: 1, pickup: true },
      { slug: "almacen-central", name: "Almacén central", qty: 0, pickup: false },
    ],
    sku: "RB5228",
    barcode: null,
    lens: null,
    ...partial,
  };
}

describe("filtro por defecto de /tienda", () => {
  it("sin marca ni categoría abre en Gafas de sol", () => {
    assert.equal(defaultCatalogFilter(), "sol");
    assert.equal(defaultCatalogFilter({ marca: "", categoria: "" }), "sol");
    assert.equal(CATALOG_FILTERS[0]?.id, "sol");
    assert.equal(CATALOG_FILTERS[0]?.label, "Gafas de sol");
    assert.deepEqual(
      CATALOG_FILTERS.map((item) => item.id),
      ["sol", "montura", "lentillas", "todo"],
    );
  });

  it("deja Todo disponible y un enlace de marca muestra todo el stock de esa marca", () => {
    assert.equal(defaultCatalogFilter({ marca: "Ray-Ban" }), "todo");
    const catalog = [
      product({ slug: "sol-rb", category: "sol", title: "Ray-Ban Aviator", model: "RB3025" }),
      product({ slug: "montura-rb", category: "montura" }),
      product({
        slug: "lentilla-acuvue",
        category: "lentilla",
        brand: "Acuvue",
        model: "Moist",
        title: "Acuvue Moist",
        isContactLens: true,
      }),
    ];
    const brandDefault = defaultCatalogFilter({ marca: "Ray-Ban" });
    const brandProducts = filterCatalogProducts(catalog, { filter: brandDefault, marca: "Ray-Ban" });
    assert.deepEqual(
      brandProducts.map((item) => item.slug).sort(),
      ["montura-rb", "sol-rb"],
    );

    const shopDefault = filterCatalogProducts(catalog, { filter: defaultCatalogFilter() });
    assert.deepEqual(
      shopDefault.map((item) => item.slug),
      ["sol-rb"],
    );

    const all = filterCatalogProducts(catalog, { filter: "todo" });
    assert.equal(all.length, 3);
  });
});

describe("monturas en el catálogo", () => {
  it("incluye una montura solo cuando tiene foto válida", () => {
    const withPhoto = groupCatalog([
      row({ id: "1", branch_id: "11111111-1111-4111-8111-111111111111", sku: "RB5228", image_url: PHOTO }),
    ]);
    assert.equal(withPhoto.length, 1);
    assert.equal(withPhoto[0]?.category, "montura");

    const fromGallery = groupCatalog([
      row({
        id: "2",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB5228-B",
        image_url: "  ",
        image_urls: ["", PHOTO],
      }),
    ]);
    assert.equal(fromGallery.length, 1);

    const withoutPhoto = groupCatalog([
      row({
        id: "3",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB5228-C",
        image_url: null,
        image_urls: [],
      }),
    ]);
    assert.equal(withoutPhoto.length, 0);
  });

  it("nunca publica cristal aunque tenga foto, stock y precio", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "cristal", image_url: PHOTO })), false);
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "LENTE-1",
        category: "cristal",
        image_url: PHOTO,
      }),
    ]);
    assert.equal(products.length, 0);
  });
});

describe("ficha y tarjeta de montura", () => {
  it("la tarjeta muestra marca/modelo y PVP", () => {
    const html = renderToStaticMarkup(createElement(ProductCard, { product: product({ cover: null, images: [] }) }));
    assert.match(html, /Ray-Ban RB5228/);
    assert.match(html, /PVP/);
    assert.match(html, /0 % IGIC\/IVA/);
  });

  it("la ficha de montura mantiene compra online y el botón de cita para graduarla", () => {
    const html = renderToStaticMarkup(
      createElement(
        CartProvider,
        null,
        createElement(ProductActions, { product: product(), stripeReady: true }),
      ),
    );
    assert.match(html, /Añadir al carrito/);
    assert.match(html, /Comprar ahora/);
    assert.match(html, /Pedir cita para graduarla/);
    assert.match(html, /#reservar/);
    assert.match(html, /motivo=Gafas/);
  });

  it("una gafa de sol no muestra el botón de graduar montura", () => {
    const html = renderToStaticMarkup(
      createElement(
        CartProvider,
        null,
        createElement(ProductActions, { product: product({ category: "sol", slug: "ray-ban-rb2140" }), stripeReady: true }),
      ),
    );
    assert.match(html, /Añadir al carrito/);
    assert.doesNotMatch(html, /Pedir cita para graduarla/);
  });

  it("la nota de PVP deja claro que el precio es de la montura sola", () => {
    const html = renderToStaticMarkup(createElement(FramePriceNote));
    assert.match(html, /montura sola/);
    assert.match(html, /Puerto de la Cruz y Arona/);
    assert.equal(html.includes(FRAME_PRICE_NOTE), true);
    const button = renderToStaticMarkup(createElement(FrameGraduationButton, { product: product() }));
    assert.match(button, /Pedir cita para graduarla/);
    assert.match(frameGraduationHref(product()), /modelo=Ray-Ban/);
  });
});

describe("reserva desde la ficha de montura", () => {
  it("lee motivo y referencia de la query para el formulario de cita", () => {
    const href = frameGraduationHref(product());
    const search = href.slice(href.indexOf("?"), href.indexOf("#"));
    assert.equal(bookingReasonFromSearch(search, site.bookingReasons), "Gafas y lentes");
    assert.match(bookingNotesFromSearch(search), /Ray-Ban RB5228/);
    assert.match(bookingNotesFromSearch(search), /RB5228/);
  });
});
