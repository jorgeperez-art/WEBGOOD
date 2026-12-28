import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MetaSmartGlassesNotice } from "../components/tienda/MetaSmartGlassesNotice";
import {
  availableFulfillments,
  checkoutStripeMetadata,
  pickupFulfillmentError,
  preferredFulfillment,
} from "../lib/tienda/checkout-rules";
import {
  cartIncludesMetaSmartGlasses,
  isMetaSmartGlasses,
  META_GLASSES_NOTICE,
} from "../lib/tienda/meta-glasses";

function branches(puerto: number, arona: number, almacen = 0) {
  return [
    { slug: "puerto-de-la-cruz", qty: puerto },
    { slug: "arona", qty: arona },
    { slug: "almacen-central", qty: almacen },
  ];
}

describe("recogida según stock de cada tienda", () => {
  it("ofrece recogida solo en Puerto de la Cruz cuando solo esa tienda tiene stock", () => {
    const lines = [{ qty: 1, branches: branches(2, 0, 0) }];
    assert.deepEqual(availableFulfillments(lines), ["pickup_puerto", "shipping_canarias"]);
    assert.equal(pickupFulfillmentError("pickup_puerto", lines), null);
    assert.match(pickupFulfillmentError("pickup_arona", lines) ?? "", /Arona/);
  });

  it("ofrece recogida solo en Arona cuando solo esa tienda tiene stock", () => {
    const lines = [{ qty: 2, branches: branches(0, 2, 1) }];
    assert.deepEqual(availableFulfillments(lines), ["pickup_arona", "shipping_canarias"]);
    assert.equal(pickupFulfillmentError("pickup_arona", lines), null);
    assert.match(pickupFulfillmentError("pickup_puerto", lines) ?? "", /Puerto de la Cruz/);
  });

  it("ofrece ambas recogidas y el envío a domicilio cuando hay stock en las dos tiendas", () => {
    const lines = [{ qty: 1, branches: branches(1, 3, 0) }];
    assert.deepEqual(availableFulfillments(lines), ["pickup_puerto", "pickup_arona", "shipping_canarias"]);
  });

  it("deja solo el envío a domicilio si el stock está únicamente en el almacén central", () => {
    const lines = [{ qty: 1, branches: branches(0, 0, 4) }];
    assert.deepEqual(availableFulfillments(lines), ["shipping_canarias"]);
    assert.match(pickupFulfillmentError("pickup_puerto", lines) ?? "", /Puerto de la Cruz/);
    assert.match(pickupFulfillmentError("pickup_arona", lines) ?? "", /Arona/);
    assert.equal(pickupFulfillmentError("shipping_canarias", lines), null);
  });

  it("en un carrito de varios productos exige stock de cada línea en la misma tienda", () => {
    const lines = [
      { qty: 1, branches: branches(1, 0, 0) },
      { qty: 1, branches: branches(0, 2, 0) },
    ];
    assert.deepEqual(availableFulfillments(lines), ["shipping_canarias"]);
    assert.match(pickupFulfillmentError("pickup_puerto", lines) ?? "", /Puerto de la Cruz/);
    assert.match(pickupFulfillmentError("pickup_arona", lines) ?? "", /Arona/);
  });

  it("oculta la recogida si la cantidad pedida supera el stock de esa tienda", () => {
    const lines = [{ qty: 2, branches: branches(1, 0, 3) }];
    assert.deepEqual(availableFulfillments(lines), ["shipping_canarias"]);
  });

  it("mantiene el envío a domicilio aunque el carrito esté vacío", () => {
    assert.deepEqual(availableFulfillments([]), ["shipping_canarias"]);
    assert.equal(preferredFulfillment("pickup_puerto", ["shipping_canarias"]), "shipping_canarias");
  });
});

describe("metadatos de Stripe para la recogida", () => {
  it("guarda la tienda de recogida elegida", () => {
    assert.deepEqual(checkoutStripeMetadata({ orderId: "ord-1", fulfillment: "pickup_puerto" }), {
      order_id: "ord-1",
      fulfillment: "pickup_puerto",
      pickup_branch: "Puerto de la Cruz",
    });
    assert.deepEqual(checkoutStripeMetadata({ orderId: "ord-2", fulfillment: "pickup_arona" }), {
      order_id: "ord-2",
      fulfillment: "pickup_arona",
      pickup_branch: "Arona",
    });
  });

  it("no inventa una tienda de recogida en el envío a domicilio", () => {
    assert.deepEqual(
      checkoutStripeMetadata({ orderId: "ord-3", fulfillment: "shipping_canarias", postalCode: "38400" }),
      {
        order_id: "ord-3",
        fulfillment: "shipping_canarias",
        postal_code: "38400",
      },
    );
  });
});

describe("detección de gafas inteligentes Meta", () => {
  it("reconoce Ray-Ban Meta por marca, título y mayúsculas", () => {
    assert.equal(isMetaSmartGlasses({ brand: "Ray-Ban Meta", model: "Wayfarer" }), true);
    assert.equal(isMetaSmartGlasses({ title: "RAY BAN META" }), true);
    assert.equal(isMetaSmartGlasses({ brand: "Ray-Ban", name: "Meta Headliner" }), true);
    assert.equal(isMetaSmartGlasses({ brand: "Ray Ban", model: "Meta" }), true);
  });

  it("reconoce Ray-Ban Meta por referencias 0RW401 y RW401", () => {
    assert.equal(isMetaSmartGlasses({ brand: "Ray-Ban", sku: "0RW4010" }), true);
    assert.equal(isMetaSmartGlasses({ barcode: "0RW4012345678" }), true);
    assert.equal(isMetaSmartGlasses({ model: "RW4012" }), true);
    assert.equal(isMetaSmartGlasses({ title: "Gafas RW 4010" }), true);
    assert.equal(isMetaSmartGlasses({ brand: "Ray-Ban", model: "RW4006" }), true);
  });

  it("reconoce Oakley Meta por marca, nombre y referencias 0OW800 y OW800", () => {
    assert.equal(isMetaSmartGlasses({ brand: "Oakley Meta", model: "HSTN" }), true);
    assert.equal(isMetaSmartGlasses({ title: "OAKLEY META Vanguard" }), true);
    assert.equal(isMetaSmartGlasses({ brand: "Oakley", name: "Meta HSTN" }), true);
    assert.equal(isMetaSmartGlasses({ sku: "0OW8001" }), true);
    assert.equal(isMetaSmartGlasses({ barcode: "0OW8002001" }), true);
    assert.equal(isMetaSmartGlasses({ model: "OW8002" }), true);
  });

  it("no marca un Ray-Ban ni un Oakley normales, sin Meta", () => {
    assert.equal(isMetaSmartGlasses({ brand: "Ray-Ban", model: "RB2140", title: "Ray-Ban RB2140" }), false);
    assert.equal(isMetaSmartGlasses({ brand: "Ray-Ban", model: "RB3025", sku: "RB3025" }), false);
    assert.equal(isMetaSmartGlasses({ brand: "Oakley", model: "Holbrook", title: "Oakley Holbrook" }), false);
    assert.equal(isMetaSmartGlasses({ brand: "Oakley", model: "Frogskins", sku: "OO9013" }), false);
    assert.equal(cartIncludesMetaSmartGlasses([{ brand: "Ray-Ban", model: "RB2140" }]), false);
    assert.equal(cartIncludesMetaSmartGlasses([{ brand: "Oakley", model: "Holbrook" }]), false);
    assert.equal(
      cartIncludesMetaSmartGlasses([
        { brand: "Oakley", model: "Holbrook" },
        { brand: "Oakley", sku: "0OW8001" },
      ]),
      true,
    );
  });
});

describe("aviso de gafas inteligentes Meta", () => {
  it("renderiza el aviso para Ray-Ban Meta y Oakley Meta", () => {
    const html = renderToStaticMarkup(createElement(MetaSmartGlassesNotice));
    assert.match(html, /role="note"/);
    assert.match(html, /Gafas inteligentes Meta \(Ray-Ban Meta y Oakley Meta\)/);
    assert.match(html, /No se admiten devoluciones nunca una vez abierta la caja/);
    assert.match(html, /ni online ni en tienda/);
    assert.match(html, /modelo, calibre y lentes/);
    assert.match(html, /antes de desprecintar/);
    assert.match(html, new RegExp(META_GLASSES_NOTICE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  });
});
