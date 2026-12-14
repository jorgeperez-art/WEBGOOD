import "server-only";
import { Resend } from "resend";
import { isTbc, phoneInternational, site, storeById } from "@/content/site";
import { addressLine } from "@/content/stores";
import type { AppointmentInput } from "@/lib/booking/types";
import { TIME_ZONE } from "@/lib/booking/time";

const when = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Confirmación al cliente y aviso a la óptica. Si falta la clave de Resend o
 * las direcciones siguen por confirmar, no envía nada y lo deja en el log.
 */
export async function sendBookingEmails(appt: AppointmentInput): Promise<boolean> {
  // La cita ya está guardada: un fallo del email nunca debe romper la reserva.
  return sendEmails(appt).catch((error) => {
    console.error("[email]", error);
    return false;
  });
}

async function sendEmails(appt: AppointmentInput): Promise<boolean> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || site.email.from;
  // Uno o varios emails de la óptica, separados por comas.
  const notifyTo = (process.env.EMAIL_NOTIFY_TO ?? site.email.notifyTo)
    .split(/[,;\s]+/)
    .filter((a) => a.includes("@") && !isTbc(a));
  if (!key || isTbc(from)) {
    console.warn("[email] Resend sin configurar: no se envían emails de la cita");
    return false;
  }

  const resend = new Resend(key);
  const fecha = when(appt.startsAt);
  const store = storeById(appt.storeId);
  const storeName = store?.name ?? appt.storeName;
  const direccion = store && !isTbc(store.address.street) ? addressLine(store) : storeName;
  const phone = store && !isTbc(store.phone) ? store.phone : "";
  const whatsapp = store && !isTbc(store.whatsapp) ? `${store.whatsapp} (${phoneInternational(store.whatsapp)})` : "";

  // Sin email del cliente (es opcional) solo se avisa a la óptica.
  const tasks: ReturnType<typeof resend.emails.send>[] = [];
  if (appt.email) {
    tasks.push(
    resend.emails.send({
      from,
      to: appt.email,
      subject: `Solicitud de cita en ${site.brand.name} (${storeName}): ${fecha}`,
      text: [
        `Hola, ${appt.name}:`,
        "",
        `Hemos recibido tu solicitud de cita en ${storeName} para el ${fecha} (${appt.reason}).`,
        "Todavía no está confirmada.",
        whatsapp
          ? `${storeName} te la confirmará por WhatsApp: ${whatsapp}.`
          : `${storeName} te la confirmará por WhatsApp.`,
        "",
        `${site.brand.name} · ${site.brand.descriptor}`,
        `Tienda: ${storeName}`,
        direccion,
        ...(phone ? [phone] : []),
      ].join("\n"),
    }),
    );
  }

  if (notifyTo.length) {
    tasks.push(
      resend.emails.send({
        from,
        to: notifyTo,
        ...(appt.email ? { replyTo: appt.email } : {}),
        subject: `Solicitud por confirmar en ${storeName}: ${fecha} · ${appt.name}`,
        html: `<p><b>${escape(appt.name)}</b> ha solicitado cita en <b>${escape(storeName)}</b> para el <b>${escape(fecha)}</b>. Hay que confirmarla por WhatsApp.</p>
<ul><li>Tienda: ${escape(storeName)}</li><li>Motivo: ${escape(appt.reason)}</li><li>Teléfono: ${escape(appt.phone || "—")}</li><li>Email: ${escape(appt.email || "—")}</li>
<li>Comentario: ${escape(appt.notes ?? "")}</li></ul>`,
      }),
    );
  }

  const results = await Promise.allSettled(tasks);
  for (const r of results) if (r.status === "rejected") console.error("[email]", r.reason);
  const toClient = appt.email ? results[0] : undefined;
  return toClient?.status === "fulfilled" && !toClient.value.error;
}
