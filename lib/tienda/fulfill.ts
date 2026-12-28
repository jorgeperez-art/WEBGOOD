import "server-only";
import type Stripe from "stripe";
import { checkoutWebhookAction, isCanariasPostalCode } from "./checkout-rules";
import { erpAdmin } from "./erp";
import { getStripe } from "./stripe";

async function incrementCouponUsageOnce(orderId: string, couponId: string | null | undefined) {
  const id = couponId?.trim();
  if (!id) return;
  const db = erpAdmin();
  if (!db) throw new Error("ERP no configurado");

  const claimed = await db
    .from("web_orders")
    .update({ coupon_usage_incremented_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("coupon_id", id)
    .is("coupon_usage_incremented_at", null)
    .select("id")
    .maybeSingle();

  if (claimed.error) {
    if (/coupon_usage_incremented_at|coupon_id/i.test(claimed.error.message)) {
      console.error("[tienda] cupón sin columna de idempotencia", claimed.error.message);
      return;
    }
    throw claimed.error;
  }
  if (!claimed.data) return;

  const { error: rpcError } = await db.rpc("increment_coupon_usage", { p_coupon_id: id });
  if (rpcError) {
    await db
      .from("web_orders")
      .update({ coupon_usage_incremented_at: null, updated_at: new Date().toISOString() })
      .eq("id", orderId);
    throw rpcError;
  }
}

function shippingPostalCode(session: Stripe.Checkout.Session): string | null {
  const fromSession = session.collected_information?.shipping_details?.address?.postal_code;
  if (fromSession) return fromSession;
  const meta = session.metadata?.postal_code;
  return meta?.trim() || null;
}

async function rememberCheckout(session: Stripe.Checkout.Session, orderId: string) {
  const db = erpAdmin();
  if (!db) throw new Error("ERP no configurado");
  const shipping = session.collected_information?.shipping_details ?? null;
  const payload = {
    stripe_checkout_session_id: session.id,
    stripe_payment_intent_id:
      typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null),
    customer_email: session.customer_details?.email ?? session.customer_email ?? null,
    customer_name: session.customer_details?.name ?? shipping?.name ?? null,
    customer_phone: session.customer_details?.phone ?? null,
    shipping_address: shipping ?? null,
    updated_at: new Date().toISOString(),
  };
  const withCoupon = session.metadata?.coupon_id
    ? {
        ...payload,
        coupon_id: session.metadata.coupon_id,
        coupon_code: session.metadata.coupon_code ?? null,
        discount_amount: session.metadata.discount_amount ? Number(session.metadata.discount_amount) : 0,
      }
    : payload;
  const { error } = await db.from("web_orders").update(withCoupon).eq("id", orderId);
  if (error && session.metadata?.coupon_id && /coupon_id|coupon_code|discount_amount/i.test(error.message)) {
    const retry = await db.from("web_orders").update(payload).eq("id", orderId);
    if (retry.error) throw retry.error;
    return;
  }
  if (error) throw error;
}

export async function fulfillCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  const db = erpAdmin();
  if (!db) throw new Error("ERP no configurado");

  const orderId = session.metadata?.order_id || session.client_reference_id;
  if (!orderId) throw new Error("La sesión de Stripe no lleva pedido");

  const selected = await db
    .from("web_orders")
    .select("id, status, fulfillment, stock_decremented_at, coupon_id")
    .eq("id", orderId)
    .maybeSingle();
  let order = selected.data as
    | { id: string; status: string; fulfillment: string; stock_decremented_at: string | null; coupon_id?: string | null }
    | null;
  if (selected.error) {
    if (!/coupon_id/i.test(selected.error.message)) throw selected.error;
    const fallback = await db
      .from("web_orders")
      .select("id, status, fulfillment, stock_decremented_at")
      .eq("id", orderId)
      .maybeSingle();
    if (fallback.error) throw fallback.error;
    order = fallback.data;
  }
  if (!order) throw new Error("Pedido no encontrado");

  if (session.payment_status === "paid") {
    await incrementCouponUsageOnce(orderId, order.coupon_id ?? session.metadata?.coupon_id ?? null);
  }

  if (order.stock_decremented_at) return;

  await rememberCheckout(session, orderId);

  if (session.payment_status !== "paid") return;

  if (order.fulfillment === "shipping_canarias") {
    const postal = shippingPostalCode(session);
    if (!isCanariasPostalCode(postal)) {
      await db
        .from("web_orders")
        .update({ status: "paid_stock_issue", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .eq("status", "pending");
      return;
    }
  }

  const { error: rpcError } = await db.rpc("fulfill_web_order", { p_order_id: orderId });
  if (rpcError) throw rpcError;
}

export async function holdUnpaidCheckout(session: Stripe.Checkout.Session): Promise<void> {
  const orderId = session.metadata?.order_id || session.client_reference_id;
  if (!orderId) return;
  await rememberCheckout(session, orderId);
}

export async function markCheckoutCancelled(sessionId: string): Promise<void> {
  const db = erpAdmin();
  if (!db) return;
  await db
    .from("web_orders")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("stripe_checkout_session_id", sessionId)
    .eq("status", "pending")
    .is("stock_decremented_at", null);
}

export async function handleCheckoutWebhook(eventType: string, session: Stripe.Checkout.Session): Promise<void> {
  const action = checkoutWebhookAction(eventType, session.payment_status);
  if (action === "fulfill") {
    await fulfillCheckoutSession(session);
    return;
  }
  if (action === "hold") {
    await holdUnpaidCheckout(session);
    return;
  }
  if (action === "cancel") {
    await markCheckoutCancelled(session.id);
  }
}

export async function retrieveCheckoutSession(sessionId: string) {
  const stripe = getStripe();
  if (!stripe) return null;
  return stripe.checkout.sessions.retrieve(sessionId);
}

/** @deprecated usar retrieveCheckoutSession */
export async function retrievePaidSession(sessionId: string) {
  return retrieveCheckoutSession(sessionId);
}
