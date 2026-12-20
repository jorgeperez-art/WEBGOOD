import { connection } from "next/server";
import { NextResponse } from "next/server";
import { parseConsent } from "@/lib/analytics/consent-state";
import { funnelRow, sanitizeFunnelEvent } from "@/lib/analytics/funnel";
import { marketingTrackingAllowed } from "@/lib/analytics/marketing-gate";
import { analyticsDb } from "@/lib/supabase/analytics";

/**
 * Recibe un paso anónimo del embudo de reserva. Inserta con la service role.
 * No hay SELECT público. Un fallo nunca debe afectar a la reserva.
 */
export async function POST(request: Request) {
  await connection();
  try {
    const raw = (await request.json()) as Record<string, unknown>;
    if (!marketingTrackingAllowed(parseConsent(typeof raw.marketingConsent === "string" ? raw.marketingConsent : ""))) {
      return NextResponse.json({ ok: true, stored: false });
    }
    const event = sanitizeFunnelEvent(raw);
    if (!event) return NextResponse.json({ ok: false }, { status: 400 });

    const db = analyticsDb();
    if (!db) return NextResponse.json({ ok: true, stored: false });

    const { error } = await db.from("booking_funnel_events").insert(funnelRow(event));
    if (error) {
      console.error("[embudo] insert", error.message);
      return NextResponse.json({ ok: true, stored: false });
    }
    return NextResponse.json({ ok: true, stored: true });
  } catch (error) {
    console.error("[embudo]", error);
    return NextResponse.json({ ok: true, stored: false });
  }
}
