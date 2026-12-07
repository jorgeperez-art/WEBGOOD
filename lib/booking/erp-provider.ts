import "server-only";
import { createClient } from "@supabase/supabase-js";
import { site } from "@/content/site";
import { freeSlots } from "./slots";
import { canaryToUtc, wallTime, weekdayOf } from "./time";
import { SlotTakenError, type BookingProvider } from "./provider";
import { notifyBookingWhatsApp } from "./whatsapp-alert";
import { freeStaff, type Shift } from "./shifts";
import type { OpeningHoursRow } from "./types";

/**
 * Reservas dentro de la agenda de goodview-erp: la web lee las citas de su
 * tabla `appointments` y crea ahí las nuevas con el estado por defecto, así salen
 * directamente en la Agenda de la app. Para bloquear un hueco basta con
 * crear una cita en la app.
 *
 * Esta conexión es la de una sola tienda (Puerto de la Cruz). El ERP no tiene
 * sucursal: no se filtra por tienda. Arona no llega aquí mientras su agenda
 * siga en "pendiente" (lo corta app/actions/booking.ts).
 */

/**
 * Columnas de `appointments` en goodview-erp que usa la web. La fecha y las
 * horas son locales de Canarias.
 */
type ErpAppointment = {
  id: string;
  date: string;
  time_start: string;
  time_end: string;
  created_at: string;
  optometrist_id?: string | null;
};

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/** Horario de reserva por defecto (site.ts), si la app no tiene uno guardado. */
const fallbackHours: OpeningHoursRow[] = site.openingHours.flatMap((row) =>
  row.days.map((day) => ({
    weekday: WEEKDAYS.indexOf(day),
    opensAt: row.opens,
    closesAt: row.closes,
    slotMinutes: site.booking.slotMinutes,
  })),
);

/** "9:30" o "09:30:00" → "09:30"; cualquier otra cosa → null. */
function hhmm(value: unknown): string | null {
  const m = typeof value === "string" ? value.trim().match(/^(\d{1,2}):(\d{2})/) : null;
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

type ErpDay = { active?: boolean; open?: string; close?: string; open2?: string; close2?: string };

/**
 * Pasa el horario de la app (Configuración → Horario de la agenda, columna
 * `optica_settings.schedule`) al formato de la web. En la app los días van de
 * "0" = domingo a "6" = sábado, con una franja de mañana y otra opcional de tarde.
 * Las citas de la web siguen siendo de 30 minutos. Devuelve null si no hay horario.
 */
export function erpScheduleToHours(schedule: unknown): OpeningHoursRow[] | null {
  const days = (schedule as { days?: Record<string, ErpDay> } | null)?.days;
  if (!days || typeof days !== "object") return null;
  const rows: OpeningHoursRow[] = [];
  for (const [key, day] of Object.entries(days)) {
    const erpWeekday = Number(key);
    if (!Number.isInteger(erpWeekday) || erpWeekday < 0 || erpWeekday > 6 || !day?.active) continue;
    for (const [open, close] of [
      [day.open, day.close],
      [day.open2, day.close2],
    ]) {
      const opensAt = hhmm(open);
      const closesAt = hhmm(close);
      if (!opensAt || !closesAt || opensAt >= closesAt) continue;
      rows.push({ weekday: (erpWeekday + 6) % 7, opensAt, closesAt, slotMinutes: site.booking.slotMinutes });
    }
  }
  return rows;
}

/**
 * Horario de la agenda guardado en la app. Si no hay ninguno o no se puede
 * leer, se usa el de site.ts para no dejar la reserva sin horas.
 */
export async function erpHours(): Promise<{ hours: OpeningHoursRow[]; source: "erp" | "site" }> {
  try {
    const { data, error } = await erpDb().from("optica_settings").select("schedule").limit(1).maybeSingle();
    if (error) throw error;
    const hours = erpScheduleToHours(data?.schedule);
    if (hours) return { hours, source: "erp" };
  } catch (error) {
    console.error("[reservas] horario de la agenda", error);
  }
  return { hours: fallbackHours, source: "site" };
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
    .select("id, date, time_start, time_end, created_at, optometrist_id")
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

/**
 * Turnos del mes de la app (tabla `agenda_shifts`). null si no se trabaja por
 * turnos (no hay ninguno guardado, o la tabla aún no existe): entonces manda el
 * horario semanal. Si hay turnos, un día sin ninguno no tiene citas.
 */
export async function erpShifts(from: string, to = from): Promise<(Shift & { date: string })[] | null> {
  const any = await erpDb().from("agenda_shifts").select("id").limit(1);
  if (any.error || !(any.data ?? []).length) return null;
  const { data, error } = await erpDb()
    .from("agenda_shifts")
    .select("date, staff_id, time_start, time_end")
    .gte("date", from)
    .lte("date", to);
  if (error) throw error;
  return (data ?? []).map((s) => ({
    date: s.date as string,
    staff_id: s.staff_id as string,
    start: String(s.time_start).slice(0, 5),
    end: String(s.time_end).slice(0, 5),
  }));
}

const asBusy = (list: ErpAppointment[]) =>
  list.map((b) => ({ start: b.time_start, end: b.time_end, optometrist_id: b.optometrist_id ?? null }));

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
    const shifts = await erpShifts(date);
    if (shifts) {
      // Por turnos: cada turno marca sus horas y cabe una cita por óptico libre.
      const weekday = weekdayOf(date);
      const hours = shifts.map((s) => ({ weekday, opensAt: s.start, closesAt: s.end, slotMinutes: site.booking.slotMinutes }));
      const busy = asBusy(await dayAppointments(date));
      const seen = new Set<string>();
      return freeSlots({ date, hours, busy: [], now: new Date(), minNoticeMinutes: site.booking.minNoticeMinutes }).filter((slot) => {
        if (seen.has(slot.startsAt)) return false;
        seen.add(slot.startsAt);
        const start = local(slot.startsAt).time.slice(0, 5);
        const end = local(slot.endsAt).time.slice(0, 5);
        return freeStaff(shifts, busy, start, end).length > 0;
      });
    }
    const [{ hours }, busy] = await Promise.all([erpHours(), dayAppointments(date)]);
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

  async getOpenDates(from, to) {
    const shifts = await erpShifts(from, to);
    return shifts ? [...new Set(shifts.map((s) => s.date))].sort() : null;
  },

  async getOpenWeekdays() {
    const { hours } = await erpHours();
    return [...new Set(hours.map((h) => h.weekday))].sort((a, b) => a - b);
  },

  async createAppointment(input) {
    const start = local(input.startsAt);
    const end = local(input.endsAt);
    const clashes = () => dayAppointments(start.date, start.time, end.time);
    // Por turnos, la cita va a un óptico de turno libre; si no, cabe una sola cita a la vez.
    const shifts = await erpShifts(start.date);
    const fits = (list: ErpAppointment[]) =>
      shifts ? freeStaff(shifts, asBusy(list), start.time.slice(0, 5), end.time.slice(0, 5)) : list.length ? [] : ["libre"];
    const staffFree = fits(await clashes());
    if (!staffFree.length) throw new SlotTakenError();
    const optometrist = shifts ? staffFree[0] : null;

    const notes = [
      `Tienda: ${input.storeName}`,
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
      ...(optometrist ? { optometrist_id: optometrist } : {}),
    };
    const insert = (values: typeof row) => erpDb().from("appointments").insert(values).select("id").single();
    let { data, error } = await insert(row);
    // 23514: la agenda no acepta ese tipo de cita; se guarda como "otro" para no perder la reserva.
    if (error?.code === "23514" && row.type !== "otro") ({ data, error } = await insert({ ...row, type: "otro" }));
    if (error || !data) throw error ?? new Error("La agenda no devolvió la cita creada");

    // La app no impide solapes: si otra reserva entró a la vez, gana la primera.
    const clash = await clashes();
    const before = clash.slice(0, Math.max(0, clash.findIndex((b) => b.id === data.id)));
    const stillFree = fits(before);
    if (!stillFree.length) {
      await erpDb().from("appointments").delete().eq("id", data.id);
      throw new SlotTakenError();
    }
    if (optometrist && !stillFree.includes(optometrist)) {
      await erpDb().from("appointments").update({ optometrist_id: stillFree[0] }).eq("id", data.id);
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
