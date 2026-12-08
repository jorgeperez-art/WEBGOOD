import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isTbc, phoneInternational, stores } from "@/content/site";

/**
 * WhatsApp de una reserva nueva hecha en la web, con la conexión UltraMsg y
 * las opciones de la app (Configuración → WhatsApp):
 *  - aviso al personal elegido (y al óptico asignado),
 *  - confirmación al cliente con el día y la hora.
 * Usa las mismas tablas que la app, así nada se envía dos veces.
 * Nunca lanza: si falla, la reserva sigue siendo válida.
 */
const TYPE_LABELS: Record<string, string> = {
  graduacion: "Graduación",
  revision: "Revisión",
  recogida: "Recogida",
  adaptacion_lentillas: "Adaptación de lentillas",
  otro: "Cita",
};

type Appt = {
  id: string;
  date: string;
  time_start: string;
  time_end: string;
  type: string;
  notes: string | null;
  optometrist_id: string | null;
};

function waNumber(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return digits.length === 9 ? `34${digits}` : digits;
}

const hhmm = (t: string) => String(t).slice(0, 5);

function prettyDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export async function notifyBookingWhatsApp(appointmentId: string) {
  try {
    const url = process.env.ERP_SUPABASE_URL?.trim();
    const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) return;
    const db = createClient(url, key, { auth: { persistSession: false } });

    const { data: settings } = await db.from("whatsapp_settings").select("*").eq("id", 1).maybeSingle();
    if (!settings?.ultramsg_instance || !settings.ultramsg_token) return;

    const { data: appt } = await db
      .from("appointments")
      .select("id, date, time_start, time_end, type, notes, optometrist_id")
      .eq("id", appointmentId)
      .maybeSingle();
    if (!appt) return;

    const send = (to: string, body: string) =>
      fetch(`https://api.ultramsg.com/${encodeURIComponent(settings.ultramsg_instance.trim())}/messages/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: settings.ultramsg_token.trim(), to, body }),
      }).catch(() => null);

    await Promise.all([
      settings.alerts_enabled ? alertStaff(db, appt as Appt, settings.notify_staff_ids ?? [], send) : null,
      settings.confirmations_enabled ? confirmToCustomer(db, appt as Appt, send) : null,
    ]);
  } catch (error) {
    console.error("[reservas] WhatsApp", error);
  }
}

type Send = (to: string, body: string) => Promise<unknown>;

async function alertStaff(db: SupabaseClient, appt: Appt, staffIds: string[], send: Send) {
  const ids = [...staffIds];
  if (appt.optometrist_id) ids.push(appt.optometrist_id);
  if (!ids.length) return;

  const { error: dup } = await db.from("whatsapp_alerts").insert({ appointment_id: String(appt.id) });
  if (dup) return;

  const { data: staff } = await db.from("staff").select("phone").in("id", ids);
  const phones = [...new Set((staff ?? []).map((s) => s.phone).filter(Boolean))] as string[];
  const text = [
    "📅 *Nueva cita por confirmar* (web)",
    `${prettyDay(appt.date)}, ${hhmm(appt.time_start)}–${hhmm(appt.time_end)}`,
    `Tipo: ${TYPE_LABELS[appt.type] ?? appt.type}`,
    "",
    String(appt.notes ?? "")
      .split("\n")
      .filter((l) => !l.startsWith("Consentimiento"))
      .join("\n"),
  ].join("\n");
  await Promise.all(phones.map((p) => send(waNumber(p), text)));
}

async function confirmToCustomer(db: SupabaseClient, appt: Appt, send: Send) {
  const notes = String(appt.notes ?? "");
  const phone = notes.match(/Tel[eé]fono:\s*([+\d\s().-]{9,})/i)?.[1]?.trim();
  if (!phone) return;
  const name = notes.match(/Reserva desde la web:\s*([^\n]+)/i)?.[1]?.trim().split(/\s+/)[0];
  const chatId = `${waNumber(phone)}@c.us`;

  const { error: dup } = await db
    .from("whatsapp_reminders")
    .insert({ appointment_id: String(appt.id), kind: "confirmacion", chat_id: chatId });
  if (dup) return;

  const tienda = notes.match(/^Tienda:\s*(.+)$/m)?.[1]?.trim() || "Puerto de la Cruz";
  const store = stores.find((item) => item.name === tienda);
  const wa =
    store && !isTbc(store.whatsapp) ? `${store.whatsapp} (${phoneInternational(store.whatsapp)})` : "";
  const body =
    `Hola${name ? ` ${name}` : ""}, hemos recibido tu solicitud de cita en *Goodview* ${tienda} para el ${prettyDay(appt.date)} a las ${hhmm(appt.time_start)}. ` +
    `Todavía no está confirmada: la tienda te la confirmará por WhatsApp${wa ? ` (${wa})` : ""}.`;
  // Queda en el historial del chat para que el asistente sepa de qué cita habla si el cliente contesta.
  await db.from("whatsapp_chats").upsert({ chat_id: chatId, last_message_at: new Date().toISOString() }, { onConflict: "chat_id" });
  await db.from("whatsapp_messages").insert({ chat_id: chatId, role: "asistente", body });
  await send(chatId, body);
}
