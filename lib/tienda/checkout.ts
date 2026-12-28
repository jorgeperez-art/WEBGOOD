import "server-only";
import { z } from "zod";
import { getCatalogFresh } from "./catalog";
import {
  checkoutStripeMetadata,
  consolidateCartLines,
  pickupFulfillmentError,
  shippingPostalError,
} from "./checkout-rules";
import { canariasShippingCents } from "./money";
import { erpAdmin } from "./erp";
import { getStripe, siteOrigin } from "./stripe";
import type { Fulfillment, StoreProduct } from "./types";

export const checkoutSchema = z.object({
  fulfillment: z.enum(["pickup_puerto", "pickup_arona", "shipping_canarias"]),
  postalCode: z.string().trim().max(12).optional(),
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
  | { ok: false; status: number; error: string; code?: "stripe_unconfigured" | "stock" | "invalid" | "postal" };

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
  const total = subtotal + shippingCents;

  const { data: order, error: orderError } = await db
    .from("web_orders")
    .insert({
      status: "pending",
      fulfillment,
      shipping_cents: shippingCents,
      subtotal_cents: subtotal,
      total_cents: total,
      currency: "eur",
      shipping_address:
        fulfillment === "shipping_canarias" ? { postal_code: input.postalCode?.trim() ?? null } : null,
    })
    .select("id")
    .single();

  if (orderError || !order) {
    console.error("[tienda] pedido", orderError?.message);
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
  try {
    session = await stripe.checkout.sessions.create({
    mode: "payment",
    locale: "es",
    currency: "eur",
    success_url: `${origin}/tienda/pedido/exito?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/tienda/pedido/cancelado`,
    client_reference_id: order.id,
    metadata: checkoutStripeMetadata({
      orderId: order.id,
      fulfillment,
      postalCode: input.postalCode,
    }),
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
