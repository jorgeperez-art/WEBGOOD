import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Aviso por WhatsApp de una reserva nueva hecha en la web, con la conexión
 * UltraMsg y las personas elegidas en la app (Configuración → WhatsApp).
 * Usa las mismas tablas que la app, así una cita nunca se avisa dos veces.
 * Nunca lanza: si falla, la reserva sigue siendo válida.
 */
const TYPE_LABELS: Record<string, string> = {
  graduacion: "Graduación",
  revision: "Revisión",
  recogida: "Recogida",
  adaptacion_lentillas: "Adaptación de lentillas",
  otro: "Cita",
};

function waNumber(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return digits.length === 9 ? `34${digits}` : digits;
}

export async function notifyBookingWhatsApp(appointmentId: string) {
  try {
    const url = process.env.ERP_SUPABASE_URL?.trim();
    const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) return;
    const db = createClient(url, key, { auth: { persistSession: false } });

    const { data: settings } = await db.from("whatsapp_settings").select("*").eq("id", 1).maybeSingle();
    if (!settings?.alerts_enabled || !settings.ultramsg_instance || !settings.ultramsg_token) return;

    const { data: appt } = await db
      .from("appointments")
      .select("id, date, time_start, time_end, type, notes, optometrist_id")
      .eq("id", appointmentId)
      .maybeSingle();
    if (!appt) return;

    const { error: dup } = await db.from("whatsapp_alerts").insert({ appointment_id: String(appt.id) });
    if (dup) return;

    const ids: string[] = [...(settings.notify_staff_ids ?? [])];
    if (appt.optometrist_id) ids.push(appt.optometrist_id);
    if (!ids.length) return;
    const { data: staff } = await db.from("staff").select("phone").in("id", ids);
    const phones = [...new Set((staff ?? []).map((s) => s.phone).filter(Boolean))] as string[];

    const day = new Date(`${appt.date}T12:00:00Z`).toLocaleDateString("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
    const text = [
      "📅 *Nueva cita* (web)",
      `${day}, ${String(appt.time_start).slice(0, 5)}–${String(appt.time_end).slice(0, 5)}`,
      `Tipo: ${TYPE_LABELS[appt.type] ?? appt.type}`,
      "",
      String(appt.notes ?? "")
        .split("\n")
        .filter((l) => !l.startsWith("Consentimiento"))
        .join("\n"),
    ].join("\n");

    await Promise.all(
      phones.map((p) =>
        fetch(`https://api.ultramsg.com/${encodeURIComponent(settings.ultramsg_instance.trim())}/messages/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: settings.ultramsg_token.trim(), to: waNumber(p), body: text }),
        }).catch(() => null),
      ),
    );
  } catch (error) {
    console.error("[reservas] aviso WhatsApp", error);
  }
}
