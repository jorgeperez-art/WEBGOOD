import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RayBanMetaNotice } from "../components/tienda/RayBanMetaNotice";
import {
  availableFulfillments,
  checkoutStripeMetadata,
  pickupFulfillmentError,
  preferredFulfillment,
} from "../lib/tienda/checkout-rules";
import {
  cartIncludesRayBanMeta,
  isRayBanMetaProduct,
  RAYBAN_META_NOTICE,
} from "../lib/tienda/rayban-meta";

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

describe("detección de Ray-Ban Meta", () => {
  it("reconoce marca, título y mayúsculas", () => {
    assert.equal(isRayBanMetaProduct({ brand: "Ray-Ban Meta", model: "Wayfarer" }), true);
    assert.equal(isRayBanMetaProduct({ title: "RAY BAN META RW4006" }), true);
    assert.equal(isRayBanMetaProduct({ brand: "Ray-Ban", name: "Meta Headliner" }), true);
    assert.equal(isRayBanMetaProduct({ brand: "Ray Ban", model: "Meta" }), true);
  });

  it("reconoce los códigos de modelo RW4006, RW4008, RW4009 y RW4010", () => {
    assert.equal(isRayBanMetaProduct({ brand: "Ray-Ban", model: "RW4006" }), true);
    assert.equal(isRayBanMetaProduct({ sku: "rw-4008" }), true);
    assert.equal(isRayBanMetaProduct({ title: "Gafas RW 4009" }), true);
    assert.equal(isRayBanMetaProduct({ model: "RW4010" }), true);
  });

  it("no marca un Ray-Ban clásico ni otro producto", () => {
    assert.equal(isRayBanMetaProduct({ brand: "Ray-Ban", model: "RB2140", title: "Ray-Ban RB2140" }), false);
    assert.equal(isRayBanMetaProduct({ brand: "Oakley", model: "Holbrook" }), false);
    assert.equal(cartIncludesRayBanMeta([{ brand: "Ray-Ban", model: "RB2140" }]), false);
    assert.equal(
      cartIncludesRayBanMeta([
        { brand: "Ray-Ban", model: "RB2140" },
        { brand: "Ray-Ban", model: "RW4006" },
      ]),
      true,
    );
  });
});

describe("aviso de Ray-Ban Meta", () => {
  it("renderiza el aviso con la prohibición y la comprobación antes de abrir la caja", () => {
    const html = renderToStaticMarkup(createElement(RayBanMetaNotice));
    assert.match(html, /role="note"/);
    assert.match(html, /No se admiten devoluciones nunca una vez abierta la caja/);
    assert.match(html, /ni en compra online ni en tienda física/);
    assert.match(html, /antes de abrir la caja/);
    assert.match(html, /modelo, calibre y cristales/);
    assert.match(html, new RegExp(RAYBAN_META_NOTICE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  });
});
