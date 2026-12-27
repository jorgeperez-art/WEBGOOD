import { connection } from "next/server";
import { marketingAllowed, parseConsent } from "@/lib/analytics/consent-state";
import { capiAccessToken, capiPixelId } from "@/lib/analytics/capi-event";
import { CAPI_TIMEOUT_MS, META_GRAPH_VERSION } from "@/lib/analytics/capi-request";
import { retrievePaidSession } from "@/lib/tienda/fulfill";
import { erpAdmin } from "@/lib/tienda/erp";

/** Purchase de servidor. Solo con consentimiento de marketing. Nunca tumba la página de éxito. */
export async function POST(request: Request) {
  await connection();
  try {
    const raw = (await request.json()) as { sessionId?: string; marketingConsent?: string };
    if (!marketingAllowed(parseConsent(raw.marketingConsent))) {
      return Response.json({ sent: false });
    }
    const token = capiAccessToken();
    const pixelId = capiPixelId();
    if (!token || !pixelId || !raw.sessionId) return Response.json({ sent: false });

    const session = await retrievePaidSession(raw.sessionId);
    if (!session || (session.payment_status !== "paid" && session.status !== "complete")) {
      return Response.json({ sent: false });
    }

    const db = erpAdmin();
    const orderId = session.metadata?.order_id || session.client_reference_id;
    let slugs: string[] = [];
    let value = (session.amount_total ?? 0) / 100;
    if (db && orderId) {
      const { data: items } = await db.from("web_order_items").select("slug").eq("order_id", orderId);
      slugs = (items ?? []).map((item) => item.slug as string);
      const { data: order } = await db.from("web_orders").select("total_cents").eq("id", orderId).maybeSingle();
      if (order?.total_cents) value = order.total_cents / 100;
    }

    const event = {
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: session.id,
      action_source: "website",
      event_source_url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://goodview.es"}/tienda/pedido/exito`,
      user_data: {},
      custom_data: {
        content_ids: slugs,
        content_type: "product",
        value,
        currency: "EUR",
      },
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CAPI_TIMEOUT_MS);
    try {
      await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${pixelId}/events`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ data: [event] }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    return Response.json({ sent: true });
  } catch (error) {
    console.error("[tienda] capi purchase", error);
    return Response.json({ sent: false });
  }
}
