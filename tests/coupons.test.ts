import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeDiscountAmount,
  isCouponEligibleItem,
  normalizeCouponCode,
  validateCouponAgainstCart,
  type CouponCartItem,
  type CouponRecord,
} from "../lib/coupons";

const NOW = new Date("2026-06-15T12:00:00.000Z");

function coupon(partial: Partial<CouponRecord> = {}): CouponRecord {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    code: "VERANO10",
    description: "10 % en la tienda",
    discount_type: "percent",
    discount_value: 10,
    starts_at: null,
    expires_at: null,
    max_uses: null,
    uses_count: 0,
    min_order_amount: 0,
    allowed_brands: null,
    allowed_product_ids: null,
    active: true,
    ...partial,
  };
}

function item(partial: Partial<CouponCartItem> = {}): CouponCartItem {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    brand: "Ray-Ban",
    unitPrice: 100,
    qty: 1,
    ...partial,
  };
}

describe("normalización del código", () => {
  it("pasa a mayúsculas y quita espacios laterales", () => {
    assert.equal(normalizeCouponCode("  verano10  "), "VERANO10");
  });
});

describe("cálculo del descuento", () => {
  it("aplica un porcentaje redondeado a 2 decimales", () => {
    assert.equal(computeDiscountAmount("percent", 10, 99.99), 10);
    const result = validateCouponAgainstCart(coupon({ discount_value: 10 }), [item({ unitPrice: 99.99 })], NOW);
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.discountAmount, 10);
      assert.equal(result.eligibleSubtotal, 99.99);
      assert.equal(result.finalTotal, 89.99);
    }
  });

  it("aplica un importe fijo", () => {
    const result = validateCouponAgainstCart(
      coupon({ discount_type: "fixed", discount_value: 15, code: "MENOS15" }),
      [item({ unitPrice: 80, qty: 1 })],
      NOW,
    );
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.discountAmount, 15);
      assert.equal(result.finalTotal, 65);
    }
  });

  it("nunca supera el subtotal elegible", () => {
    assert.equal(computeDiscountAmount("fixed", 50, 30), 30);
    const result = validateCouponAgainstCart(
      coupon({ discount_type: "fixed", discount_value: 50 }),
      [item({ unitPrice: 30 })],
      NOW,
    );
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.discountAmount, 30);
      assert.equal(result.finalTotal, 0);
    }
  });

  it("nunca es negativo", () => {
    assert.equal(computeDiscountAmount("percent", -10, 40), 0);
    assert.equal(computeDiscountAmount("fixed", -5, 40), 0);
  });
});

describe("vigencia y usos", () => {
  it("rechaza un cupón aún no vigente", () => {
    const result = validateCouponAgainstCart(coupon({ starts_at: "2026-07-01T00:00:00.000Z" }), [item()], NOW);
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "not_started");
      assert.match(result.error, /aún no está vigente/);
    }
  });

  it("acepta el cupón justo en starts_at", () => {
    const result = validateCouponAgainstCart(coupon({ starts_at: NOW.toISOString() }), [item()], NOW);
    assert.equal(result.valid, true);
  });

  it("rechaza un cupón caducado", () => {
    const result = validateCouponAgainstCart(coupon({ expires_at: "2026-06-01T00:00:00.000Z" }), [item()], NOW);
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "expired");
      assert.match(result.error, /caducado/);
    }
  });

  it("acepta el cupón justo en expires_at", () => {
    const result = validateCouponAgainstCart(coupon({ expires_at: NOW.toISOString() }), [item()], NOW);
    assert.equal(result.valid, true);
  });

  it("rechaza un cupón agotado", () => {
    const result = validateCouponAgainstCart(coupon({ max_uses: 3, uses_count: 3 }), [item()], NOW);
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "exhausted");
      assert.match(result.error, /agotado/);
    }
  });
});

describe("pedido mínimo y filtros", () => {
  it("valida el mínimo contra el subtotal completo del carrito", () => {
    const result = validateCouponAgainstCart(coupon({ min_order_amount: 150 }), [item({ unitPrice: 100 })], NOW);
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "min_order");
      assert.match(result.error, /pedido mínimo/);
    }
  });

  it("acepta el mínimo cuando el carrito llega justo", () => {
    const result = validateCouponAgainstCart(coupon({ min_order_amount: 100 }), [item({ unitPrice: 100 })], NOW);
    assert.equal(result.valid, true);
  });

  it("filtra por marca sin distinguir mayúsculas y descuenta solo lo elegible", () => {
    const result = validateCouponAgainstCart(
      coupon({ allowed_brands: ["ray-ban"], discount_value: 10 }),
      [item({ brand: "Ray-Ban", unitPrice: 100 }), item({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", brand: "Oakley", unitPrice: 50 })],
      NOW,
    );
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.eligibleSubtotal, 100);
      assert.equal(result.discountAmount, 10);
      assert.equal(result.cartSubtotal, 150);
      assert.equal(result.finalTotal, 140);
    }
  });

  it("filtra por id de producto", () => {
    const eligibleId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const result = validateCouponAgainstCart(
      coupon({ allowed_product_ids: [eligibleId], discount_type: "fixed", discount_value: 20 }),
      [
        item({ id: eligibleId, unitPrice: 80 }),
        item({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", brand: "Oakley", unitPrice: 40 }),
      ],
      NOW,
    );
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.eligibleSubtotal, 80);
      assert.equal(result.discountAmount, 20);
      assert.equal(result.finalTotal, 100);
    }
  });

  it("si hay marca e id, el producto es elegible si cumple marca O id", () => {
    const oakley = item({
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      brand: "Oakley",
      unitPrice: 60,
    });
    const rayban = item({ brand: "Ray-Ban", unitPrice: 90 });
    const other = item({
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      brand: "Persol",
      unitPrice: 70,
    });
    const mixed = coupon({
      allowed_brands: ["Ray-Ban"],
      allowed_product_ids: [oakley.id],
      discount_value: 10,
    });
    assert.equal(isCouponEligibleItem(rayban, mixed), true);
    assert.equal(isCouponEligibleItem(oakley, mixed), true);
    assert.equal(isCouponEligibleItem(other, mixed), false);

    const result = validateCouponAgainstCart(mixed, [rayban, oakley, other], NOW);
    assert.equal(result.valid, true);
    if (result.valid) {
      assert.equal(result.eligibleSubtotal, 150);
      assert.equal(result.discountAmount, 15);
      assert.equal(result.finalTotal, 205);
    }
  });

  it("rechaza el cupón si ningún producto del carrito es elegible", () => {
    const result = validateCouponAgainstCart(
      coupon({ allowed_brands: ["Persol"] }),
      [item({ brand: "Ray-Ban" })],
      NOW,
    );
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "not_applicable");
      assert.match(result.error, /no se aplica/);
    }
  });
});

describe("cupón inactivo o inexistente", () => {
  it("rechaza un cupón inactivo", () => {
    const result = validateCouponAgainstCart(coupon({ active: false }), [item()], NOW);
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "inactive");
      assert.equal(result.status, 400);
      assert.match(result.error, /no está activo/);
    }
  });

  it("rechaza un cupón inexistente", () => {
    const result = validateCouponAgainstCart(null, [item()], NOW);
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.reason, "not_found");
      assert.equal(result.status, 404);
      assert.match(result.error, /No encontramos/);
    }
  });
});
