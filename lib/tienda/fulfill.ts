import "server-only";
import type Stripe from "stripe";
import { checkoutWebhookAction, isCanariasPostalCode } from "./checkout-rules";
import { erpAdmin } from "./erp";
import { getStripe } from "./stripe";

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
  const { error } = await db
    .from("web_orders")
    .update({
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id:
        typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null),
      customer_email: session.customer_details?.email ?? session.customer_email ?? null,
      customer_name: session.customer_details?.name ?? shipping?.name ?? null,
      customer_phone: session.customer_details?.phone ?? null,
      shipping_address: shipping ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  if (error) throw error;
}

export async function fulfillCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  const db = erpAdmin();
  if (!db) throw new Error("ERP no configurado");

  const orderId = session.metadata?.order_id || session.client_reference_id;
  if (!orderId) throw new Error("La sesión de Stripe no lleva pedido");

  const { data: order, error } = await db
    .from("web_orders")
    .select("id, status, fulfillment, stock_decremented_at")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  if (!order) throw new Error("Pedido no encontrado");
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
