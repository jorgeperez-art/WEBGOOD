import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkoutWebhookAction,
  consolidateCartLines,
  isCanariasPostalCode,
  orderViewStatus,
  shippingPostalError,
} from "../lib/tienda/checkout-rules";

describe("líneas repetidas del checkout", () => {
  it("suma las cantidades del mismo slug", () => {
    assert.deepEqual(
      consolidateCartLines([
        { slug: "ray-ban-a", qty: 1 },
        { slug: "oakley-b", qty: 2 },
        { slug: "ray-ban-a", qty: 2 },
      ]),
      [
        { slug: "ray-ban-a", qty: 3 },
        { slug: "oakley-b", qty: 2 },
      ],
    );
  });
});

describe("código postal de Canarias", () => {
  it("acepta Las Palmas y Santa Cruz de Tenerife", () => {
    assert.equal(isCanariasPostalCode("35001"), true);
    assert.equal(isCanariasPostalCode("38400"), true);
  });

  it("rechaza códigos de fuera de Canarias", () => {
    assert.equal(isCanariasPostalCode("28001"), false);
    assert.equal(isCanariasPostalCode("08001"), false);
    assert.match(shippingPostalError("shipping_canarias", "28001") ?? "", /solo a Canarias/);
    assert.equal(shippingPostalError("pickup_puerto", "28001"), null);
  });
});

describe("webhook de pagos diferidos", () => {
  it("no descuenta stock si checkout.session.completed llega unpaid", () => {
    assert.equal(checkoutWebhookAction("checkout.session.completed", "unpaid"), "hold");
    assert.equal(checkoutWebhookAction("checkout.session.completed", "paid"), "fulfill");
  });

  it("async_payment_succeeded cumple el pedido y async_payment_failed lo cancela", () => {
    assert.equal(checkoutWebhookAction("checkout.session.async_payment_succeeded", "paid"), "fulfill");
    assert.equal(checkoutWebhookAction("checkout.session.async_payment_failed", "unpaid"), "cancel");
  });
});

describe("página de éxito", () => {
  it("no confirma un pedido sin sesión válida", () => {
    assert.equal(orderViewStatus({ sessionFound: false }), "invalid");
    assert.equal(orderViewStatus({ sessionFound: true, paymentStatus: "unpaid", orderStatus: "pending" }), "pending");
    assert.equal(orderViewStatus({ sessionFound: true, paymentStatus: "paid", orderStatus: "paid" }), "paid");
    assert.equal(
      orderViewStatus({ sessionFound: true, paymentStatus: "paid", orderStatus: "paid_stock_issue" }),
      "paid_stock_issue",
    );
  });
});
