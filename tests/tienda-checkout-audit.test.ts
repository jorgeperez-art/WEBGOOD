import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CHECKOUT_ALLOWED_PAYMENT_METHOD_TYPES,
  checkoutWebhookAction,
  consolidateCartLines,
  isCanariasPostalCode,
  orderViewStatus,
  shippingPostalError,
} from "../lib/tienda/checkout-rules";

describe("métodos de pago de Stripe Checkout", () => {
  it("permite solo tarjeta, Revolut Pay y Klarna", () => {
    assert.deepEqual([...CHECKOUT_ALLOWED_PAYMENT_METHOD_TYPES], ["card", "revolut_pay", "klarna"]);
  });

  it("pasa esos métodos al crear la sesión de Checkout", () => {
    const source = readFileSync(fileURLToPath(new URL("../lib/tienda/checkout.ts", import.meta.url)), "utf8");
    assert.match(source, /allowed_payment_method_types:\s*\[\.\.\.CHECKOUT_ALLOWED_PAYMENT_METHOD_TYPES\]/);
    assert.doesNotMatch(source, /(?<!allowed_)payment_method_types:/);
    assert.doesNotMatch(source, /amazon_pay|"link"/);
  });
});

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
