import "server-only";
import { createClient } from "@supabase/supabase-js";
import { site } from "@/content/site";
import { freeSlots } from "./slots";
import { canaryToUtc, wallTime } from "./time";
import { SlotTakenError, type BookingProvider } from "./provider";
import { notifyBookingWhatsApp } from "./whatsapp-alert";
import type { OpeningHoursRow } from "./types";

/**
 * Reservas dentro de la agenda de goodview-erp: la web lee las citas de su
 * tabla `appointments` y crea ahí las nuevas con el estado por defecto, así salen
 * directamente en la Agenda de la app. Para bloquear un hueco basta con
 * crear una cita en la app.
 */

/**
 * Columnas de `appointments` en goodview-erp que usa la web. La fecha y las
 * horas son locales de Canarias.
 */
type ErpAppointment = { id: string; date: string; time_start: string; time_end: string; created_at: string };

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/**
 * Lee el horario desde optica_settings del ERP.
 * El ERP usa getDay() (0=dom, 1=lun…6=sab).
 * OpeningHoursRow usa (0=lun…6=dom), igual que WEEKDAYS.
 * Conversión: erpDay 0(dom)→6, erpDay N→N-1.
 */
async function getHoursFromErp(): Promise<OpeningHoursRow[]> {
  try {
    const { data } = await erpDb()
      .from("optica_settings")
      .select("schedule")
      .limit(1)
      .single();

    const sched = data?.schedule;
    if (!sched?.days) return getFallbackHours();

    const rows: OpeningHoursRow[] = [];
    const slotMinutes: number = sched.slot_interval ?? site.booking.slotMinutes;

    for (const [erpDayStr, dayConf] of Object.entries(sched.days) as [string, any][]) {
      if (!dayConf?.active) continue;
      const erpDay = parseInt(erpDayStr, 10);
      // Convertir: ERP 0(dom)→6, ERP 1(lun)→0, ERP 2(mar)→1 …
      const weekday = erpDay === 0 ? 6 : erpDay - 1;

      if (dayConf.open && dayConf.close) {
        rows.push({ weekday, opensAt: dayConf.open, closesAt: dayConf.close, slotMinutes });
      }
      if (dayConf.open2 && dayConf.close2) {
        rows.push({ weekday, opensAt: dayConf.open2, closesAt: dayConf.close2, slotMinutes });
      }
    }
    return rows.length > 0 ? rows : getFallbackHours();
  } catch {
    return getFallbackHours();
  }
}

/** Fallback: horario de site.ts si el ERP no responde o no tiene config. */
function getFallbackHours(): OpeningHoursRow[] {
  return site.openingHours.flatMap((row) =>
    row.days.map((day) => ({
      weekday: WEEKDAYS.indexOf(day),
      opensAt: row.opens,
      closesAt: row.closes,
      slotMinutes: site.booking.slotMinutes,
    })),
  );
}

/** Motivo de la web → tipo de cita de la app. */
const TYPES: Record<string, string> = {
  "Exámenes y salud visual": "revision",
  "Terapia visual e infancia": "revision",
  "Lentes de contacto": "adaptacion_lentillas",
};

/** Día y hora locales ("YYYY-MM-DD", "HH:MM:SS") de un instante ISO. */
function local(iso: string) {
  const w = wallTime(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${w.year}-${pad(w.month)}-${pad(w.day)}`, time: `${pad(w.hour)}:${pad(w.minute)}:00` };
}

function erpDb() {
  // Se recortan espacios y saltos de línea que a veces se cuelan al pegar en Vercel.
  const url = process.env.ERP_SUPABASE_URL?.trim();
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("Faltan ERP_SUPABASE_URL o ERP_SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Citas no canceladas de un día; con `from`/`to` ("HH:MM:SS"), solo las que se solapan. */
async function dayAppointments(date: string, from?: string, to?: string) {
  let query = erpDb()
    .from("appointments")
    .select("id, date, time_start, time_end, created_at")
    .eq("date", date)
    .neq("status", "cancelada");
  if (from && to) query = query.lt("time_start", to).gt("time_end", from);
  const { data, error } = await query
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ErpAppointment[];
}

/** Día cerrado desde la app (Configuración → días bloqueados, tabla `blocked_days`). */
async function isBlockedDay(date: string) {
  const { data, error } = await erpDb().from("blocked_days").select("date").eq("date", date).limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

/** Ficha existente con ese email o teléfono, para enlazar la cita. */
async function findPatientStrict(email: string, phone: string): Promise<string | null> {
  const { data, error } = await erpDb()
    .from("patients")
    .select("id")
    .or([email ? `email.eq.${email.toLowerCase()}` : null, phone ? `phone.eq.${phone.replace(/[^\d+]/g, "")}` : null].filter(Boolean).join(","))
    .limit(1);
  if (error) throw error;
  return data?.[0]?.id ?? null;
}

/** Enlazar la ficha es un extra: si falla, la cita se crea igual sin paciente. */
const findPatient = (email: string, phone: string) => findPatientStrict(email, phone).catch(() => null);

export const erpProvider: BookingProvider = {
  async getAvailableSlots(date) {
    if (await isBlockedDay(date)) return [];
    const [busy, hours] = await Promise.all([dayAppointments(date), getHoursFromErp()]);
    return freeSlots({
      date,
      hours,
      busy: busy.map((b) => ({
        startsAt: canaryToUtc(b.date, b.time_start.slice(0, 5)).toISOString(),
        endsAt: canaryToUtc(b.date, b.time_end.slice(0, 5)).toISOString(),
      })),
      now: new Date(),
      minNoticeMinutes: site.booking.minNoticeMinutes,
    });
  },

  async createAppointment(input) {
    const start = local(input.startsAt);
    const end = local(input.endsAt);
    const clashes = () => dayAppointments(start.date, start.time, end.time);
    if ((await clashes()).length) throw new SlotTakenError();

    const notes = [
      `Reserva desde la web: ${input.name}`,
      input.phone ? `Teléfono: ${input.phone}` : null,
      input.email ? `Email: ${input.email}` : null,
      `Motivo: ${input.reason}`,
      input.notes ? `Comentario: ${input.notes}` : null,
      `Consentimiento: ${input.consentAt}`,
    ].filter(Boolean);

    const row = {
      patient_id: await findPatient(input.email, input.phone),
      type: TYPES[input.reason] ?? "otro",
      // Sin estado: la agenda pone el suyo por defecto (sus estados no coinciden con la documentación).
      notes: notes.join("\n"),
      date: start.date,
      time_start: start.time,
      time_end: end.time,
    };
    const insert = (values: typeof row) => erpDb().from("appointments").insert(values).select("id").single();
    let { data, error } = await insert(row);
    // 23514: la agenda no acepta ese tipo de cita; se guarda como "otro" para no perder la reserva.
    if (error?.code === "23514" && row.type !== "otro") ({ data, error } = await insert({ ...row, type: "otro" }));
    if (error || !data) throw error ?? new Error("La agenda no devolvió la cita creada");

    // La app no impide solapes: si otra reserva entró a la vez, gana la primera.
    const clash = await clashes();
    if (clash[0] && clash[0].id !== data.id) {
      await erpDb().from("appointments").delete().eq("id", data.id);
      throw new SlotTakenError();
    }
    await notifyBookingWhatsApp(data.id);
    return { id: data.id };
  },
};

/**
 * Diagnóstico: crea y borra al momento una cita de prueba (año 2000,
 * cancelada) con los mismos campos que una reserva real, para ver por qué
 * falla el guardado sin tener que reservar.
 */
export async function erpInsertCheck() {
  const results: Record<string, unknown> = {};
  for (const type of ["otro", ...new Set(Object.values(TYPES))]) {
    const { data, error } = await erpDb()
      .from("appointments")
      .insert({
        patient_id: null,
        type,
        notes: "Prueba de diagnóstico de la web (se borra sola)",
        date: "2000-01-01",
        time_start: "09:00:00",
        time_end: "09:30:00",
      })
      .select("id")
      .single();
    if (error) {
      results[type] = { ok: false, codigo: error.code, mensaje: error.message, detalle: error.details };
      continue;
    }
    const removed = await erpDb().from("appointments").delete().eq("id", data.id);
    results[type] = { ok: true, borrada: !removed.error };
  }
  try {
    results.buscarPaciente = { ok: true, encontrado: Boolean(await findPatientStrict("prueba@example.com", "600000000")) };
  } catch (error) {
    results.buscarPaciente = { ok: false, mensaje: (error as Error).message };
  }
  return results;
}

/**
 * Diagnóstico: cuántas reservas de la web hay en la agenda y de qué días,
 * sin datos personales.
 */
export async function erpWebBookings() {
  const { data, error } = await erpDb()
    .from("appointments")
    .select("date, time_start, status, created_at")
    .ilike("notes", "Reserva desde la web%")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return { ok: false, mensaje: error.message };
  return {
    ok: true,
    ultimas: (data ?? []).map((a) => ({
      cita: `${a.date} ${String(a.time_start).slice(0, 5)}`,
      estado: a.status,
      creada: a.created_at,
    })),
  };
}

/**
 * Diagnóstico: tablas y columnas de la base de la app (sin datos), para
 * encontrar dónde guarda cosas como los días bloqueados.
 */
export async function erpTables() {
  const url = process.env.ERP_SUPABASE_URL?.trim();
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
  if (!res.ok) return { ok: false, estado: res.status };
  const spec = (await res.json()) as { definitions?: Record<string, { properties?: Record<string, unknown> }> };
  return Object.fromEntries(
    Object.entries(spec.definitions ?? {}).map(([table, def]) => [table, Object.keys(def.properties ?? {})]),
  );
}
