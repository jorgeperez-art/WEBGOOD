import "server-only";
import { z } from "zod";
import { getCatalogFresh } from "./catalog";
import {
  CHECKOUT_ALLOWED_PAYMENT_METHOD_TYPES,
  checkoutStripeMetadata,
  consolidateCartLines,
  pickupFulfillmentError,
  shippingPostalError,
} from "./checkout-rules";
import { eurosToDiscountCents, validateCouponForCart } from "./coupon-server";
import { canariasShippingCents } from "./money";
import { erpAdmin } from "./erp";
import { getStripe, siteOrigin } from "./stripe";
import type { Fulfillment, StoreProduct } from "./types";
import { normalizeCouponCode, roundMoney } from "@/lib/coupons";

export const checkoutSchema = z.object({
  fulfillment: z.enum(["pickup_puerto", "pickup_arona", "shipping_canarias"]),
  postalCode: z.string().trim().max(12).optional(),
  couponCode: z.string().trim().max(64).optional(),
  items: z
    .array(
      z.object({
        slug: z.string().min(1).max(120),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(30),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type CheckoutResult =
  | { ok: true; url: string }
  | { ok: false; status: number; error: string; code?: "stripe_unconfigured" | "stock" | "invalid" | "postal" | "coupon" };

function resolveLines(catalog: StoreProduct[], items: CheckoutInput["items"]) {
  const lines: { product: StoreProduct; qty: number }[] = [];
  for (const item of items) {
    const product = catalog.find((p) => p.slug === item.slug);
    if (!product) return { error: "Algún producto ya no está disponible." };
    if (item.qty > product.stock) return { error: `No hay stock suficiente de ${product.title}.` };
    lines.push({ product, qty: item.qty });
  }
  return { lines };
}

export async function createCheckoutSession(input: CheckoutInput): Promise<CheckoutResult> {
  const postalError = shippingPostalError(input.fulfillment, input.postalCode);
  if (postalError) return { ok: false, status: 400, code: "postal", error: postalError };

  const stripe = getStripe();
  if (!stripe) {
    return {
      ok: false,
      status: 503,
      code: "stripe_unconfigured",
      error: "Pagos online en activación — reserva por WhatsApp mientras tanto",
    };
  }

  const db = erpAdmin();
  if (!db) return { ok: false, status: 503, error: "La tienda no está conectada al inventario." };

  const catalog = await getCatalogFresh();
  const resolved = resolveLines(catalog, consolidateCartLines(input.items));
  if ("error" in resolved && resolved.error) {
    return { ok: false, status: 409, code: "stock", error: resolved.error };
  }
  const lines = resolved.lines!;
  const fulfillment = input.fulfillment as Fulfillment;
  const pickupError = pickupFulfillmentError(
    fulfillment,
    lines.map((line) => ({ qty: line.qty, branches: line.product.branches })),
  );
  if (pickupError) return { ok: false, status: 409, code: "stock", error: pickupError };
  const shippingCents = fulfillment === "shipping_canarias" ? canariasShippingCents() : 0;
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceCents * line.qty, 0);

  const couponCode = input.couponCode ? normalizeCouponCode(input.couponCode) : "";
  let couponId: string | null = null;
  let discountCents = 0;
  let discountAmount = 0;
  if (couponCode) {
    try {
      const validated = await validateCouponForCart(
        couponCode,
        lines.map((line) => ({ slug: line.product.slug, id: line.product.id, qty: line.qty })),
      );
      if (!validated.valid) {
        return { ok: false, status: validated.status, code: "coupon", error: validated.error };
      }
      couponId = validated.coupon.id;
      discountAmount = validated.discountAmount;
      discountCents = eurosToDiscountCents(validated.discountAmount);
    } catch (error) {
      console.error("[tienda] cupón", error);
      return { ok: false, status: 503, code: "coupon", error: "No se ha podido validar el cupón." };
    }
  }

  const total = Math.max(0, subtotal - discountCents) + shippingCents;
  if (total > 0 && total < 50) {
    return {
      ok: false,
      status: 400,
      code: "coupon",
      error: "El total a pagar debe ser al menos 0,50 €.",
    };
  }
  if (total === 0) {
    return {
      ok: false,
      status: 400,
      code: "coupon",
      error: "El cupón deja el pedido a 0 €. Escríbenos por WhatsApp para completarlo en tienda.",
    };
  }

  const orderInsert: Record<string, unknown> = {
    status: "pending",
    fulfillment,
    shipping_cents: shippingCents,
    subtotal_cents: subtotal,
    total_cents: total,
    currency: "eur",
    shipping_address:
      fulfillment === "shipping_canarias" ? { postal_code: input.postalCode?.trim() ?? null } : null,
  };
  if (couponId) {
    orderInsert.coupon_id = couponId;
    orderInsert.coupon_code = couponCode;
    orderInsert.discount_amount = discountAmount;
  }

  const { data: order, error: orderError } = await db
    .from("web_orders")
    .insert(orderInsert)
    .select("id")
    .single();

  if (orderError || !order) {
    console.error("[tienda] pedido", orderError?.message);
    if (couponId && /coupon_id|coupon_code|discount_amount/i.test(orderError?.message ?? "")) {
      return { ok: false, status: 503, code: "coupon", error: "Los cupones aún no están activos en el inventario." };
    }
    return { ok: false, status: 500, error: "No se ha podido preparar el pedido." };
  }

  const { error: itemsError } = await db.from("web_order_items").insert(
    lines.map((line) => ({
      order_id: order.id,
      slug: line.product.slug,
      group_key: line.product.groupKey,
      title: line.product.title,
      brand: line.product.brand,
      model: line.product.model,
      color: line.product.color,
      size: line.product.size,
      quantity: line.qty,
      unit_price_cents: line.product.priceCents,
      image_url: line.product.cover,
    })),
  );
  if (itemsError) {
    console.error("[tienda] líneas", itemsError.message);
    await db.from("web_orders").delete().eq("id", order.id).eq("status", "pending");
    return { ok: false, status: 500, error: "No se ha podido preparar el pedido." };
  }

  const origin = siteOrigin();
  let session;
  let stripeCouponId: string | null = null;
  try {
    if (couponId && discountCents > 0) {
      const stripeCoupon = await stripe.coupons.create({
        amount_off: discountCents,
        currency: "eur",
        duration: "once",
        max_redemptions: 1,
        name: couponCode.slice(0, 40),
        metadata: { coupon_id: couponId, coupon_code: couponCode, order_id: order.id },
      });
      stripeCouponId = stripeCoupon.id;
    }

    session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "es",
      currency: "eur",
      allowed_payment_method_types: [...CHECKOUT_ALLOWED_PAYMENT_METHOD_TYPES],
      success_url: `${origin}/tienda/pedido/exito?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/tienda/pedido/cancelado`,
      client_reference_id: order.id,
      metadata: {
        ...checkoutStripeMetadata({
          orderId: order.id,
          fulfillment,
          postalCode: input.postalCode,
        }),
        ...(couponId
          ? {
              coupon_id: couponId,
              coupon_code: couponCode,
              discount_amount: roundMoney(discountAmount).toFixed(2),
            }
          : {}),
      },
      ...(stripeCouponId ? { discounts: [{ coupon: stripeCouponId }] } : {}),
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      ...(fulfillment === "shipping_canarias"
        ? {
            shipping_address_collection: { allowed_countries: ["ES"] },
            shipping_options: [
              {
                shipping_rate_data: {
                  type: "fixed_amount",
                  fixed_amount: { amount: shippingCents, currency: "eur" },
                  display_name: shippingCents === 0 ? "Envío a Canarias (gratis)" : "Envío a Canarias",
                },
              },
            ],
          }
        : {}),
      line_items: lines.map((line) => ({
        quantity: line.qty,
        price_data: {
          currency: "eur",
          unit_amount: line.product.priceCents,
          product_data: {
            name: line.product.title,
            images: line.product.cover ? [line.product.cover] : undefined,
          },
        },
      })),
    });
  } catch (error) {
    console.error("[tienda] stripe", error);
    await db.from("web_orders").delete().eq("id", order.id).eq("status", "pending");
    return { ok: false, status: 500, error: "No se ha podido abrir el pago." };
  }

  if (!session.url) {
    await db.from("web_orders").delete().eq("id", order.id).eq("status", "pending");
    return { ok: false, status: 500, error: "Stripe no ha devuelto la página de pago." };
  }

  await db.from("web_orders").update({ stripe_checkout_session_id: session.id, updated_at: new Date().toISOString() }).eq("id", order.id);

  return { ok: true, url: session.url };
}
