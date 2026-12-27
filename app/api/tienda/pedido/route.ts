import { connection } from "next/server";
import { retrievePaidSession } from "@/lib/tienda/fulfill";
import { erpAdmin } from "@/lib/tienda/erp";

/** Resumen del pedido pagado para la página de éxito y el evento Purchase. */
export async function GET(request: Request) {
  await connection();
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim();
  if (!sessionId) return Response.json({ error: "Falta la sesión." }, { status: 400 });

  const session = await retrievePaidSession(sessionId);
  if (!session) return Response.json({ paid: false });

  const db = erpAdmin();
  const orderId = session.metadata?.order_id || session.client_reference_id;
  let slugs: string[] = [];
  let totalCents = session.amount_total ?? 0;
  if (db && orderId) {
    const { data: items } = await db.from("web_order_items").select("slug, quantity, unit_price_cents").eq("order_id", orderId);
    slugs = (items ?? []).map((item) => item.slug as string);
    const { data: order } = await db.from("web_orders").select("total_cents, status").eq("id", orderId).maybeSingle();
    if (order?.total_cents) totalCents = order.total_cents;
  }

  return Response.json({
    paid: session.payment_status === "paid" || session.status === "complete",
    eventId: session.id,
    slugs,
    totalCents,
  });
}
