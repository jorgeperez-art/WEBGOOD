import "server-only";
import { createClient } from "@supabase/supabase-js";
import { site, storeById } from "@/content/site";
import { puerto } from "@/content/stores";
import { freeSlots } from "./slots";
import { canaryDate, canaryToUtc, wallTime, weekdayOf } from "./time";
import { SlotTakenError, type BookingProvider } from "./provider";
import { notifyBookingWhatsApp } from "./whatsapp-alert";
import { freeStaff, type Shift } from "./shifts";
import { ATTRIBUTION_FIELDS, attributionNote } from "./attribution";
import type { OpeningHoursRow } from "./types";

/**
 * Reservas dentro de la agenda de goodview-erp: la web lee las citas de su
 * tabla `appointments` y crea ahí las nuevas con el estado por defecto, así salen
 * directamente en la Agenda de la app. Para bloquear un hueco basta con
 * crear una cita en la app.
 *
 * Cada tienda filtra por appointments.branch_id, agenda_shifts.branch_id y
 * blocked_days.branch_id (ids de content/stores.ts). Si esa columna aún no
 * existe, Puerto sigue sin filtrar y Arona no enseña ni guarda horas.
 * La cita se guarda con estado por_confirmar. Si la agenda todavía no acepta
 * ese estado, se guarda sin él para no perder la reserva de Puerto.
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
  // Es el motivo que ofrece el formulario (content/site.ts). Sin esta entrada llegaba como "otro".
  "Examen visual y salud visual": "revision",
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

type DbError = { code?: string; message?: string } | null;

/** Las columnas utm_* todavía no están en esta base. */
function missingAttributionColumn(error: DbError) {
  if (!error) return false;
  return (
    (error.code === "42703" || error.code === "PGRST204" || /column/i.test(error.message ?? "")) &&
    /utm_|landing_path|referrer_host/i.test(error.message ?? "")
  );
}

/** La columna branch_id todavía no está en esta base. */
function missingBranchColumn(error: DbError) {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204" || /branch_id/i.test(error.message ?? "");
}

/** true en cuanto la agenda ya tiene sucursales. No se memoriza el "no". */
let branchColumnReady: boolean | null = null;
async function hasBranchColumn() {
  if (branchColumnReady === true) return true;
  const probe = await erpDb().from("appointments").select("branch_id").limit(1);
  if (!probe.error) {
    branchColumnReady = true;
    return true;
  }
  if (missingBranchColumn(probe.error)) return false;
  throw probe.error;
}

function storeOf(storeId?: string) {
  return storeById(storeId ?? puerto.id) ?? puerto;
}

/** Citas no canceladas de un día; con `from`/`to` ("HH:MM:SS"), solo las que se solapan. */
async function dayAppointments(date: string, from?: string, to?: string, branchId?: string | null) {
  const run = (withBranch: boolean) => {
    let query = erpDb()
      .from("appointments")
      .select("id, date, time_start, time_end, created_at, optometrist_id")
      .eq("date", date)
      .neq("status", "cancelada");
    if (withBranch && branchId) query = query.eq("branch_id", branchId);
    if (from && to) query = query.lt("time_start", to).gt("time_end", from);
    return query.order("created_at", { ascending: true }).order("id", { ascending: true });
  };
  let { data, error } = await run(true);
  if (branchId && missingBranchColumn(error)) ({ data, error } = await run(false));
  if (error) throw error;
  return (data ?? []) as ErpAppointment[];
}

/** Día cerrado desde la app (Configuración → días bloqueados, tabla `blocked_days`). */
async function isBlockedDay(date: string, branchId?: string | null) {
  const run = (withBranch: boolean) => {
    let query = erpDb().from("blocked_days").select("date").eq("date", date);
    if (withBranch && branchId) query = query.eq("branch_id", branchId);
    return query.limit(1);
  };
  let { data, error } = await run(true);
  if (branchId && missingBranchColumn(error)) ({ data, error } = await run(false));
  if (error) throw error;
  return (data ?? []).length > 0;
}

/**
 * Turnos del mes de la app (tabla `agenda_shifts`). null si no se trabaja por
 * turnos (no hay ninguno guardado, o la tabla aún no existe): entonces manda el
 * horario semanal. Si hay turnos, un día sin ninguno no tiene citas.
 */
function mapShifts(rows: { date: string; staff_id: string; time_start: string; time_end: string }[]) {
  return rows.map((s) => ({
    date: s.date,
    staff_id: s.staff_id,
    start: String(s.time_start).slice(0, 5),
    end: String(s.time_end).slice(0, 5),
  }));
}

/**
 * Turnos entre dos fechas. null = esta tienda no trabaja por turnos.
 * Con branchId, solo los de esa sucursal. Si la columna no existe, null para
 * Arona y el listado sin filtrar para Puerto.
 */
export async function erpShifts(
  from: string,
  to = from,
  branchId?: string | null,
): Promise<(Shift & { date: string })[] | null> {
  const column = branchId ? await hasBranchColumn() : false;
  if (branchId && !column) return branchId === puerto.erpBranchId ? erpShifts(from, to) : null;
  const anyQuery = erpDb().from("agenda_shifts").select("id").limit(1);
  const any = branchId && column ? await anyQuery.eq("branch_id", branchId) : await anyQuery;
  if (any.error) {
    if (branchId && missingBranchColumn(any.error)) return null;
    throw any.error;
  }
  if (!(any.data ?? []).length) return null;
  let query = erpDb()
    .from("agenda_shifts")
    .select("date, staff_id, time_start, time_end")
    .gte("date", from)
    .lte("date", to);
  if (branchId && column) query = query.eq("branch_id", branchId);
  const { data, error } = await query;
  if (branchId && missingBranchColumn(error)) return null;
  if (error) throw error;
  return mapShifts((data ?? []) as { date: string; staff_id: string; time_start: string; time_end: string }[]);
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

async function branchFilter(storeId?: string) {
  const store = storeOf(storeId);
  const column = await hasBranchColumn();
  return { store, branchId: column ? store.erpBranchId : null };
}

async function availabilityOf(storeId?: string) {
  const { store, branchId } = await branchFilter(storeId);
  if (!branchId && store.id !== "puerto") return "no-hours" as const;
  const shifts = await erpShifts(canaryDate(new Date()), canaryDate(new Date(), site.booking.daysAhead), branchId);
  if (shifts) return "shifts" as const;
  return store.id === "puerto" ? ("weekly" as const) : ("no-hours" as const);
}

export const erpProvider: BookingProvider = {
  async getStoreAvailability(storeId) {
    return availabilityOf(storeId);
  },

  async getAvailableSlots(date, storeId) {
    const { store, branchId } = await branchFilter(storeId);
    if ((await availabilityOf(store.id)) === "no-hours") return [];
    if (await isBlockedDay(date, branchId)) return [];
    const shifts = await erpShifts(date, date, branchId);
    if (shifts) {
      // Por turnos: cada turno marca sus horas y cabe una cita por óptico libre.
      const weekday = weekdayOf(date);
      const hours = shifts.map((s) => ({ weekday, opensAt: s.start, closesAt: s.end, slotMinutes: site.booking.slotMinutes }));
      const busy = asBusy(await dayAppointments(date, undefined, undefined, branchId));
      const seen = new Set<string>();
      return freeSlots({ date, hours, busy: [], now: new Date(), minNoticeMinutes: site.booking.minNoticeMinutes }).filter((slot) => {
        if (seen.has(slot.startsAt)) return false;
        seen.add(slot.startsAt);
        const start = local(slot.startsAt).time.slice(0, 5);
        const end = local(slot.endsAt).time.slice(0, 5);
        return freeStaff(shifts, busy, start, end).length > 0;
      });
    }
    const [{ hours }, busy] = await Promise.all([erpHours(), dayAppointments(date, undefined, undefined, branchId)]);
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

  async getOpenDates(from, to, storeId) {
    const { branchId } = await branchFilter(storeId);
    const shifts = await erpShifts(from, to, branchId);
    return shifts ? [...new Set(shifts.map((s) => s.date))].sort() : null;
  },

  async getOpenWeekdays(storeId) {
    const { store } = await branchFilter(storeId);
    if (store.id !== "puerto") return [];
    const { hours } = await erpHours();
    return [...new Set(hours.map((h) => h.weekday))].sort((a, b) => a - b);
  },

  async createAppointment(input) {
    const store = storeOf(input.storeId);
    const { branchId } = await branchFilter(store.id);
    if (!branchId && store.id !== "puerto") {
      throw new Error("La agenda todavía no distingue la tienda de Arona");
    }
    const start = local(input.startsAt);
    const end = local(input.endsAt);
    const clashes = () => dayAppointments(start.date, start.time, end.time, branchId);
    // Por turnos, la cita va a un óptico de turno libre; si no, cabe una sola cita a la vez.
    const shifts = await erpShifts(start.date, start.date, branchId);
    const fits = (list: ErpAppointment[]) =>
      shifts ? freeStaff(shifts, asBusy(list), start.time.slice(0, 5), end.time.slice(0, 5)) : list.length ? [] : ["libre"];
    const staffFree = fits(await clashes());
    if (!staffFree.length) throw new SlotTakenError();
    const optometrist = shifts ? staffFree[0] : null;

    const notes = [
      `Tienda: ${input.storeName}`,
      store.erpBranchSlug ? `Sucursal: ${store.erpBranchSlug}` : null,
      `Reserva desde la web: ${input.name}`,
      input.phone ? `Teléfono: ${input.phone}` : null,
      input.email ? `Email: ${input.email}` : null,
      `Motivo: ${input.reason}`,
      input.notes ? `Comentario: ${input.notes}` : null,
      attributionNote(input.attribution),
      `Consentimiento: ${input.consentAt}`,
    ].filter(Boolean);

    const patientId = await findPatient(input.email, input.phone);
    if (patientId && branchId) {
      await erpDb()
        .from("patient_branches")
        .upsert({ patient_id: patientId, branch_id: branchId }, { onConflict: "patient_id,branch_id" })
        .then(() => undefined, () => undefined);
    }

    const core = {
      patient_id: patientId,
      type: TYPES[input.reason] ?? "otro",
      notes: notes.join("\n"),
      date: start.date,
      time_start: start.time,
      time_end: end.time,
      ...(optometrist ? { optometrist_id: optometrist } : {}),
    };
    const insert = async (values: Record<string, unknown>) => {
      const attempt = (v: Record<string, unknown>) => erpDb().from("appointments").insert(v).select("id").single();
      const res = await attempt(values);
      // Las columnas utm_* llegan con la migración de origen. Antes de aplicarla, la cita se guarda sin ellas
      // (el origen sigue en las notas).
      if (missingAttributionColumn(res.error)) {
        const rest = { ...values };
        for (const field of ATTRIBUTION_FIELDS) delete rest[field];
        return attempt(rest);
      }
      return res;
    };
    let payload: Record<string, unknown> = branchId
      ? { ...core, branch_id: branchId, status: "por_confirmar" }
      : core;
    payload = { ...payload, ...input.attribution };
    let { data, error } = await insert(payload);
    // 23514: la agenda no acepta ese tipo de cita; se guarda como "otro".
    if (error?.code === "23514" && payload.type !== "otro") {
      payload = { ...payload, type: "otro" };
      ({ data, error } = await insert(payload));
    }
    // El estado por_confirmar llega con la migración de sucursales. Antes, no se fija.
    if (error?.code === "23514" && "status" in payload) {
      const withoutStatus = { ...payload };
      delete withoutStatus.status;
      payload = withoutStatus;
      ({ data, error } = await insert(payload));
    }
    if (missingBranchColumn(error)) {
      if (store.id !== "puerto") throw new Error("La agenda todavía no distingue la tienda de Arona");
      ({ data, error } = await insert(core));
      if (error?.code === "23514" && core.type !== "otro") ({ data, error } = await insert({ ...core, type: "otro" }));
    }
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
