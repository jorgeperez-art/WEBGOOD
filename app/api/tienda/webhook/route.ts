import { connection } from "next/server";
import { getStripe } from "@/lib/tienda/stripe";
import { handleCheckoutWebhook } from "@/lib/tienda/fulfill";

export async function POST(request: Request) {
  await connection();
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret) {
    return Response.json({ error: "Webhook no configurado." }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Falta la firma." }, { status: 400 });

  const payload = await request.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch (error) {
    console.error("[tienda] firma webhook", error);
    return Response.json({ error: "Firma no válida." }, { status: 400 });
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded" ||
      event.type === "checkout.session.async_payment_failed" ||
      event.type === "checkout.session.expired"
    ) {
      await handleCheckoutWebhook(event.type, event.data.object);
    }
  } catch (error) {
    console.error("[tienda] webhook", error);
    return Response.json({ error: "No se ha podido registrar el pedido." }, { status: 500 });
  }

  return Response.json({ received: true });
}
