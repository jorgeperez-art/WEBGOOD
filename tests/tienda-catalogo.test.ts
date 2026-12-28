import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupCatalog, groupKey, hasCatalogPhoto, imagesOf } from "../lib/tienda/group";
import { eurosToCents, canariasShippingCents } from "../lib/tienda/money";
import { collectPagedRows, CATALOG_PAGE_SIZE } from "../lib/tienda/paginate";
import { catalogKind, isWebVisible } from "../lib/tienda/visibility";
import type { ProductRow } from "../lib/tienda/types";

const PHOTO = "https://example.supabase.co/storage/v1/object/public/productos/rb2140.jpg";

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

  it("publica monturas con stock y precio", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "montura" })), true);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "montura", web_visible: true })), true);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "montura", web_visible: false })), false);
  });

  it("web_visible false oculta una gafa de sol", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", web_visible: false })), false);
  });

  it("exige stock y precio de venta", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", stock_qty: 0 })), false);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", sale_price: null })), false);
  });

  it("publica lentillas de color y soluciones con foto", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "LC-1",
        category: "lentilla_color",
        brand: "Acuvue",
        model: "Define",
        image_url: PHOTO,
      }),
      row({
        id: "2",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "SOL-1",
        category: "solucion",
        brand: "Renu",
        model: "Fresh",
        image_url: PHOTO,
      }),
    ]);
    assert.equal(products.length, 2);
    assert.equal(catalogKind(products[0]), "lentillas");
    assert.equal(catalogKind(products[1]), "lentillas");
  });

  it("publica lentilla_color y solucion junto a lentilla y liquido", () => {
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "lentilla" })), true);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "liquido" })), true);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "lentilla_color" })), true);
    assert.equal(isWebVisible(row({ id: "1", branch_id: "a", category: "solucion" })), true);
  });

  it("agrupa lentilla_color y solucion en lentillas", () => {
    assert.equal(catalogKind({ category: "lentilla", isContactLens: false }), "lentillas");
    assert.equal(catalogKind({ category: "liquido", isContactLens: false }), "lentillas");
    assert.equal(catalogKind({ category: "lentilla_color", isContactLens: false }), "lentillas");
    assert.equal(catalogKind({ category: "solucion", isContactLens: false }), "lentillas");
    assert.equal(catalogKind({ category: "sol", isContactLens: false }), "sol");
    assert.equal(catalogKind({ category: "montura", isContactLens: false }), "montura");
    assert.equal(catalogKind({ category: "cristal", isContactLens: false }), "otros");
  });
});

describe("fotos del catálogo", () => {
  it("exige una URL no vacía en image_url o image_urls", () => {
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a" })), false);
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a", image_url: "" })), false);
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a", image_url: "   " })), false);
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a", image_urls: [] })), false);
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a", image_urls: ["", "  "] })), false);
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a", image_url: PHOTO })), true);
    assert.equal(hasCatalogPhoto(row({ id: "1", branch_id: "a", image_urls: ["  ", PHOTO] })), true);
    assert.deepEqual(imagesOf(row({ id: "1", branch_id: "a", image_url: `  ${PHOTO}  ` })), [PHOTO]);
  });

  it("no publica un producto sin foto", () => {
    const products = groupCatalog([
      row({ id: "1", branch_id: "11111111-1111-4111-8111-111111111111", sku: "RB2140" }),
    ]);
    assert.equal(products.length, 0);
  });

  it("publica una montura solo cuando el grupo tiene foto válida", () => {
    const withoutPhoto = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "GV-M1",
        category: "montura",
        brand: "Etnia Barcelona",
        model: "Brutal",
      }),
    ]);
    assert.equal(withoutPhoto.length, 0);

    const blankPhoto = groupCatalog([
      row({
        id: "2",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "GV-M1",
        category: "montura",
        image_url: "  ",
        image_urls: ["", "   "],
      }),
    ]);
    assert.equal(blankPhoto.length, 0);

    const withPhoto = groupCatalog([
      row({
        id: "3",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "GV-M1",
        category: "montura",
        brand: "Etnia Barcelona",
        model: "Brutal",
        image_url: PHOTO,
      }),
    ]);
    assert.equal(withPhoto.length, 1);
    assert.equal(withPhoto[0].category, "montura");
    assert.equal(withPhoto[0].cover, PHOTO);
  });

  it("nunca publica cristal aunque tenga foto y web_visible true", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "LENTE-1",
        category: "cristal",
        web_visible: true,
        image_url: PHOTO,
      }),
    ]);
    assert.equal(products.length, 0);
  });

  it("no publica si todas las fotos del grupo son espacios o arrays vacíos", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB2140",
        image_url: "  ",
        image_urls: ["", "   "],
      }),
      row({
        id: "2",
        branch_id: "22222222-2222-4222-8222-222222222222",
        sku: "RB2140",
        image_url: null,
        image_urls: [],
      }),
    ]);
    assert.equal(products.length, 0);
  });

  it("publica el grupo si al menos una sucursal tiene foto y suma el stock visible", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB2140",
        stock_qty: 1,
        image_url: null,
        image_urls: [],
      }),
      row({
        id: "2",
        branch_id: "22222222-2222-4222-8222-222222222222",
        sku: "RB2140",
        stock_qty: 2,
        image_url: PHOTO,
      }),
      row({
        id: "3",
        branch_id: "33333333-3333-4333-8333-333333333333",
        sku: "RB2140",
        stock_qty: 4,
        image_url: " ",
        image_urls: [],
      }),
    ]);
    assert.equal(products.length, 1);
    assert.equal(products[0].stock, 7);
    assert.deepEqual(products[0].images, [PHOTO]);
    assert.equal(products[0].cover, PHOTO);
    assert.equal(products[0].branches.find((b) => b.slug === "puerto-de-la-cruz")?.qty, 1);
    assert.equal(products[0].branches.find((b) => b.slug === "arona")?.qty, 2);
    assert.equal(products[0].branches.find((b) => b.slug === "almacen-central")?.qty, 4);
  });

  it("no usa la foto de una fila oculta para publicar el grupo", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB2140",
        stock_qty: 2,
        image_url: null,
      }),
      row({
        id: "2",
        branch_id: "22222222-2222-4222-8222-222222222222",
        sku: "RB2140",
        stock_qty: 5,
        image_url: PHOTO,
        web_visible: false,
      }),
    ]);
    assert.equal(products.length, 0);
  });
});

describe("agrupación multi-almacén", () => {
  it("suma el stock de la misma referencia", () => {
    const products = groupCatalog([
      row({
        id: "1",
        branch_id: "11111111-1111-4111-8111-111111111111",
        sku: "RB2140",
        stock_qty: 1,
        image_url: PHOTO,
      }),
      row({
        id: "2",
        branch_id: "22222222-2222-4222-8222-222222222222",
        sku: "RB2140",
        stock_qty: 2,
        image_url: PHOTO,
      }),
    ]);
    assert.equal(products.length, 1);
    assert.equal(products[0].id, "2");
    assert.deepEqual([...products[0].ids].sort(), ["1", "2"]);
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
        image_url: PHOTO,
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

describe("paginación del catálogo", () => {
  it("recorre más de 1.000 filas sin truncar", async () => {
    const total = 3300;
    const source = Array.from({ length: total }, (_, index) => index);
    const pages: Array<[number, number]> = [];

    const result = await collectPagedRows<number>(async (from, to) => {
      pages.push([from, to]);
      return { data: source.slice(from, to + 1), error: null };
    });

    assert.equal(result.error, null);
    assert.equal(result.data?.length, total);
    assert.deepEqual(result.data, source);
    assert.equal(pages.length, 4);
    assert.deepEqual(pages[0], [0, CATALOG_PAGE_SIZE - 1]);
    assert.deepEqual(pages[3], [3000, 3999]);
  });

  it("pide una página extra cuando hay exactamente 1.000 filas", async () => {
    const source = Array.from({ length: CATALOG_PAGE_SIZE }, (_, index) => index);
    let calls = 0;
    const result = await collectPagedRows<number>(async (from, to) => {
      calls += 1;
      return { data: source.slice(from, to + 1), error: null };
    });
    assert.equal(result.data?.length, CATALOG_PAGE_SIZE);
    assert.equal(calls, 2);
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
