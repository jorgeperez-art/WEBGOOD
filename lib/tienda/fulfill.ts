import "server-only";
import type Stripe from "stripe";
import { erpAdmin } from "./erp";
import { getStripe } from "./stripe";

export async function fulfillCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  const db = erpAdmin();
  if (!db) throw new Error("ERP no configurado");

  const orderId = session.metadata?.order_id || session.client_reference_id;
  if (!orderId) throw new Error("La sesión de Stripe no lleva pedido");

  const { data: order, error } = await db.from("web_orders").select("id, status, stock_decremented_at").eq("id", orderId).maybeSingle();
  if (error) throw error;
  if (!order) throw new Error("Pedido no encontrado");
  if (order.stock_decremented_at) return;

  const shipping = session.collected_information?.shipping_details ?? null;
  const { error: updateError } = await db
    .from("web_orders")
    .update({
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
      customer_email: session.customer_details?.email ?? session.customer_email ?? null,
      customer_name: session.customer_details?.name ?? shipping?.name ?? null,
      customer_phone: session.customer_details?.phone ?? null,
      shipping_address: shipping ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  if (updateError) throw updateError;

  const { error: rpcError } = await db.rpc("fulfill_web_order", { p_order_id: orderId });
  if (rpcError) throw rpcError;
}

export async function markCheckoutCancelled(sessionId: string): Promise<void> {
  const db = erpAdmin();
  if (!db) return;
  await db
    .from("web_orders")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("stripe_checkout_session_id", sessionId)
    .eq("status", "pending");
}

export async function retrievePaidSession(sessionId: string) {
  const stripe = getStripe();
  if (!stripe) return null;
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  return session;
}
