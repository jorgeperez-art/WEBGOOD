import { connection } from "next/server";
import { lookupOrderSummary } from "@/lib/tienda/order-status";

/** Estado real del pedido para la página de éxito y el evento Purchase. */
export async function GET(request: Request) {
  await connection();
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim();
  if (!sessionId) return Response.json({ error: "Falta la sesión." }, { status: 400 });

  const summary = await lookupOrderSummary(sessionId);
  return Response.json({
    paid: summary.status === "paid" || summary.status === "paid_stock_issue",
    status: summary.status,
    eventId: summary.sessionId,
    slugs: summary.slugs,
    totalCents: summary.totalCents,
  });
}
