import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductActions } from "../components/tienda/ProductActions";
import { CartProvider } from "../components/tienda/CartProvider";
import {
  isMontura,
  monturaProductActions,
  MONTURA_ADD_TO_CART_LABEL,
  MONTURA_BOOKING_HREF,
  MONTURA_BOOKING_LABEL,
  MONTURA_PRICE_NOTE,
} from "../lib/tienda/montura";
import type { StoreProduct } from "../lib/tienda/types";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function product(partial: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    ids: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
    slug: "etnia-brutal",
    groupKey: "sku:GV-M1",
    title: "Etnia Barcelona Brutal · 53",
    brand: "Etnia Barcelona",
    model: "Brutal",
    color: null,
    size: "53",
    category: "montura",
    isContactLens: false,
    webDescription: null,
    description: "Etnia Barcelona Brutal.",
    priceCents: 18900,
    stock: 2,
    images: ["https://wtcpsfrhhhcwidnhebda.supabase.co/storage/v1/object/public/productos/brutal.jpg"],
    cover: "https://wtcpsfrhhhcwidnhebda.supabase.co/storage/v1/object/public/productos/brutal.jpg",
    branches: [
      { slug: "puerto-de-la-cruz", name: "Puerto de la Cruz", qty: 1, pickup: true },
      { slug: "arona", name: "Arona", qty: 1, pickup: true },
      { slug: "almacen-central", name: "Almacén central", qty: 0, pickup: false },
    ],
    sku: "GV-M1",
    barcode: null,
    lens: null,
    ...partial,
  };
}

describe("ficha y tarjeta de montura", () => {
  it("reconoce category montura", () => {
    assert.equal(isMontura({ category: "montura" }), true);
    assert.equal(isMontura({ category: "sol" }), false);
  });

  it("mantiene la compra online y el botón para pedir cita de graduación", () => {
    const actions = monturaProductActions({ category: "montura" });
    assert.equal(actions.addToCart, true);
    assert.equal(actions.bookingHref, MONTURA_BOOKING_HREF);
    assert.equal(actions.bookingLabel, MONTURA_BOOKING_LABEL);
    assert.equal(actions.priceNote, MONTURA_PRICE_NOTE);
    assert.match(MONTURA_PRICE_NOTE, /montura sola/);
    assert.match(MONTURA_PRICE_NOTE, /Puerto de la Cruz y Arona/);
  });

  it("en una gafa de sol no añade el botón de graduar", () => {
    const actions = monturaProductActions({ category: "sol" });
    assert.equal(actions.addToCart, true);
    assert.equal(actions.bookingHref, null);
  });

  it("la tarjeta muestra marca/modelo, foto completa y PVP", () => {
    const source = readFileSync(resolve("components/tienda/ProductCard.tsx"), "utf8");
    assert.match(source, /product\.title/);
    assert.match(source, /object-contain/);
    assert.match(source, /PVP \$\{formatEuros\(product\.priceCents\)\}/);
    assert.match(source, /isMontura\(product\)/);
  });

  it("la ficha de montura renderiza Añadir al carrito y Pedir cita para graduarla", () => {
    const html = renderToStaticMarkup(
      createElement(CartProvider, null, createElement(ProductActions, { product: product(), stripeReady: true })),
    );
    assert.match(html, new RegExp(MONTURA_ADD_TO_CART_LABEL));
    assert.match(html, new RegExp(MONTURA_BOOKING_LABEL));
    assert.match(html, /href="\/#reservar"/);
    assert.match(html, /Comprar ahora/);
  });

  it("la ficha de sol no muestra Pedir cita para graduarla", () => {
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

  it("el SQL de la vista auto-publica montura, exige foto y excluye cristal", () => {
    const sql = readFileSync(resolve("supabase/migrations/0007_tienda_monturas_up.sql"), "utf8");
    assert.match(sql, /'montura'/);
    assert.match(sql, /category is distinct from 'cristal'/);
    assert.match(sql, /image_url/);
    assert.match(sql, /image_urls/);
    assert.match(sql, /create or replace view public\.web_catalog_products/);
  });
});
