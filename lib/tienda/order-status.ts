import "server-only";
import { orderViewStatus, type OrderViewStatus } from "./checkout-rules";
import { erpAdmin } from "./erp";
import { retrieveCheckoutSession } from "./fulfill";

export type OrderSummary = {
  status: OrderViewStatus;
  sessionId: string | null;
  totalCents: number;
  slugs: string[];
  items: { title: string; quantity: number; unitPriceCents: number }[];
};

export async function lookupOrderSummary(sessionId: string | null | undefined): Promise<OrderSummary> {
  const empty: OrderSummary = { status: "invalid", sessionId: null, totalCents: 0, slugs: [], items: [] };
  const id = sessionId?.trim();
  if (!id) return empty;

  const session = await retrieveCheckoutSession(id);
  if (!session) return empty;

  const db = erpAdmin();
  const orderId = session.metadata?.order_id || session.client_reference_id;
  let orderStatus: string | null = null;
  let totalCents = session.amount_total ?? 0;
  let items: OrderSummary["items"] = [];
  let slugs: string[] = [];

  if (db && orderId) {
    const { data: order } = await db.from("web_orders").select("status, total_cents").eq("id", orderId).maybeSingle();
    orderStatus = order?.status ?? null;
    if (order?.total_cents) totalCents = order.total_cents;
    const { data: lines } = await db
      .from("web_order_items")
      .select("slug, title, quantity, unit_price_cents")
      .eq("order_id", orderId);
    items = (lines ?? []).map((line) => ({
      title: String(line.title),
      quantity: Number(line.quantity),
      unitPriceCents: Number(line.unit_price_cents),
    }));
    slugs = (lines ?? []).map((line) => String(line.slug));
  }

  return {
    status: orderViewStatus({
      sessionFound: true,
      paymentStatus: session.payment_status,
      orderStatus,
    }),
    sessionId: session.id,
    totalCents,
    slugs,
    items,
  };
}
