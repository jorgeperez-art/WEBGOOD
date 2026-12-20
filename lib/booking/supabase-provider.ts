import "server-only";
import { site, storeById } from "@/content/site";
import { supabaseAdmin } from "@/lib/supabase/server";
import { ATTRIBUTION_FIELDS, attributionColumns, attributionNote } from "./attribution";
import { freeSlots } from "./slots";
import { canaryDate, canaryToUtc } from "./time";
import { SlotTakenError, type BookingProvider } from "./provider";

export const supabaseProvider: BookingProvider = {
  async getStoreAvailability(storeId) {
    return storeById(storeId)?.id === "arona" ? "no-hours" : "weekly";
  },
  async getAvailableSlots(date, storeId) {
    if (storeById(storeId ?? "puerto")?.id === "arona") return [];
    const db = supabaseAdmin();
    const dayStart = canaryToUtc(date, "00:00").toISOString();
    const dayEnd = canaryToUtc(canaryDate(new Date(`${date}T12:00:00Z`), 1), "00:00").toISOString();

    const [hours, blocked, booked] = await Promise.all([
      db.from("opening_hours").select("weekday, opens_at, closes_at, slot_minutes"),
      db.from("blocked_slots").select("starts_at, ends_at").lt("starts_at", dayEnd).gt("ends_at", dayStart),
      db
        .from("appointments")
        .select("starts_at, ends_at")
        .neq("status", "cancelled")
        .lt("starts_at", dayEnd)
        .gt("ends_at", dayStart),
    ]);
    const error = hours.error ?? blocked.error ?? booked.error;
    if (error) throw error;

    return freeSlots({
      date,
      hours: (hours.data ?? []).map((h) => ({
        weekday: h.weekday,
        opensAt: String(h.opens_at).slice(0, 5),
        closesAt: String(h.closes_at).slice(0, 5),
        slotMinutes: h.slot_minutes,
      })),
      busy: [...(blocked.data ?? []), ...(booked.data ?? [])].map((b) => ({ startsAt: b.starts_at, endsAt: b.ends_at })),
      now: new Date(),
      minNoticeMinutes: site.booking.minNoticeMinutes,
    });
  },

  async createAppointment(input) {
    const core = {
      reason: input.reason,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      name: input.name,
      phone: input.phone,
      email: input.email,
      notes: [`Tienda: ${input.storeName}`, attributionNote(input.attribution), input.notes].filter(Boolean).join("\n") || null,
      consent_at: input.consentAt,
    };
    const withAttribution = { ...core, ...attributionColumns(input.attribution) };
    let { data, error } = await supabaseAdmin().from("appointments").insert(withAttribution).select("id").single();
    // Antes de aplicar la migración de UTM, la cita se guarda igual (el origen sigue en las notas).
    if (error && (error.code === "42703" || error.code === "PGRST204" || /utm_|landing_path|referrer_host/i.test(error.message))) {
      const rest = { ...withAttribution };
      for (const field of ATTRIBUTION_FIELDS) delete rest[field];
      ({ data, error } = await supabaseAdmin().from("appointments").insert(rest).select("id").single());
    }
    // 23P01: la restricción de no solapamiento ha saltado.
    if (error?.code === "23P01") throw new SlotTakenError();
    if (error || !data) throw error ?? new Error("No se pudo guardar la cita");
    return { id: data.id };
  },
};
