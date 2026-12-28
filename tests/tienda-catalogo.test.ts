import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupCatalog, groupKey } from "../lib/tienda/group";
import { eurosToCents, canariasShippingCents } from "../lib/tienda/money";
import { isWebVisible } from "../lib/tienda/visibility";
import type { ProductRow } from "../lib/tienda/types";

function row(partial: Partial<ProductRow> & Pick<ProductRow, "id" | "branch_id">): ProductRow {
  return {
    sku: null,
    barcode: null,
    name: "Producto",
    brand: "Ray-Ban",
    model: "RB2140",
    color: "901",
    material: null,
    size: "52",
    category: "sol",
    is_contact_lens: false,
    sale_price: 120,
    stock_qty: 1,
    image_url: null,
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

describe("visibilidad de la tienda", () => {
  it("publica gafas de sol con stock y precio", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a" })), true);
  });

  it("nunca publica lentes oftálmicas", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "cristal" })), false);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "cristal", web_visible: true })), false);
  });

  it("oculta monturas salvo web_visible true", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "montura" })), false);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "montura", web_visible: true })), true);
  });

  it("web_visible false oculta una gafa de sol", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", web_visible: false })), false);
  });

  it("exige stock y precio de venta", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", stock_qty: 0 })), false);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", sale_price: null })), false);
  });
});

describe("agrupación multi-almacén", () => {
  it("suma el stock de la misma referencia", () => {
    const products = groupCatalog([
      row({ id: "1", branch_id: "11111111-1111-4111-8111-111111111111", sku: "RB2140", stock_qty: 1 }),
      row({ id: "2", branch_id: "22222222-2222-4222-8222-222222222222", sku: "RB2140", stock_qty: 2 }),
    ]);
    assert.equal(products.length, 1);
    assert.equal(products[0].stock, 3);
    assert.equal(products[0].branches.find((b) => b.slug === "puerto-de-la-cruz")?.qty, 1);
    assert.equal(products[0].branches.find((b) => b.slug === "arona")?.qty, 2);
    assert.equal(products[0].webDescription, null);
    assert.match(products[0].description, /Ray-Ban RB2140/);
    assert.match(products[0].description, /GoodView Tenerife/);
  });

  it("usa web_description cuando el ERP la trae", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB2140",
        web_description: "Ray-Ban Aviator en stock en goodview Tenerife.",
      }),
    ]);
    assert.equal(products[0].webDescription, "Ray-Ban Aviator en stock en goodview Tenerife.");
    assert.equal(products[0].description, "Ray-Ban Aviator en stock en goodview Tenerife.");
  });

  it("agrupa por barcode antes que por atributos", () => {
    assert.equal(groupKey({ barcode: "123", sku: "A", brand: "X", model: "Y", color: "Z", size: "1" }), "barcode:123");
  });
});

describe("precios", () => {
  it("pasa euros a céntimos", () => {
    assert.equal(eurosToCents("180.00"), 18000);
  });

  it("el envío a Canarias por defecto es 0", () => {
    assert.equal(canariasShippingCents(""), 0);
    assert.equal(canariasShippingCents("450"), 450);
  });
});
