"use server";

import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { reasonsForStore, site, storeBooksOnline, storeById } from "@/content/site";
import { BookingNotConfiguredError, SlotTakenError, getBookingProvider } from "@/lib/booking/provider";
import { cleanAttribution } from "@/lib/booking/attribution";
import { appointmentSchema, dateSchema, type FieldErrors } from "@/lib/booking/schema";
import { canaryDate } from "@/lib/booking/time";
import type { Slot } from "@/lib/booking/types";
import { sendBookingEmails } from "@/lib/email/send";
import { isRateLimited } from "@/lib/rate-limit";
import { sendScheduleConversion } from "@/lib/analytics/capi";
import { parseConsent } from "@/lib/analytics/consent-state";
import { bookingEventId } from "@/lib/analytics/events";
import { marketingTrackingAllowed } from "@/lib/analytics/marketing-gate";
import { funnelRow, isSessionId } from "@/lib/analytics/funnel";
import { analyticsDb } from "@/lib/supabase/analytics";

export type SlotsResult = { ok: true; slots: Slot[] } | { ok: false; error: string };

export async function getSlotsAction(date: string, storeId: string): Promise<SlotsResult> {
  const store = storeById(storeId);
  if (!store) return { ok: false, error: "Elige una tienda" };
  // Arona (u otra tienda sin sucursal en el ERP) no lee la agenda de Puerto.
  if (!storeBooksOnline(store)) {
    return { ok: false, error: "La reserva online de esta tienda aún no está disponible." };
  }

  const parsed = dateSchema.safeParse(date);
  const today = canaryDate(new Date());
  const last = canaryDate(new Date(), site.booking.daysAhead);
  if (!parsed.success || date < today || date > last) return { ok: false, error: "Elige un día disponible" };

  try {
    const provider = await getBookingProvider();
    if ((await provider.getStoreAvailability?.(store.id)) === "no-hours") {
      return { ok: false, error: "Esta tienda aún no tiene horas. Escríbenos por WhatsApp." };
    }
    return { ok: true, slots: await provider.getAvailableSlots(date, store.id) };
  } catch (error) {
    console.error("[reservas] franjas", error);
    return { ok: false, error: "No hemos podido cargar las horas. Llámanos o inténtalo en unos minutos." };
  }
}

/** Días de la semana con horario de reserva (0 = lunes), o null si hay que usar los de site.ts. */
export async function getOpenWeekdaysAction(storeId = "puerto"): Promise<number[] | null> {
  try {
    const provider = await getBookingProvider();
    return provider.getOpenWeekdays ? await provider.getOpenWeekdays(storeId) : null;
  } catch (error) {
    console.error("[reservas] días abiertos", error);
    return null;
  }
}

export type StoreAvailabilityResult = "shifts" | "weekly" | "no-hours";

/** Cómo tiene la agenda esa tienda. Arona sin turnos es "no-hours". */
export async function getStoreAvailabilityAction(storeId: string): Promise<StoreAvailabilityResult> {
  const store = storeById(storeId);
  if (!store || !storeBooksOnline(store)) return "no-hours";
  try {
    const provider = await getBookingProvider();
    return (await provider.getStoreAvailability?.(store.id)) ?? "weekly";
  } catch (error) {
    console.error("[reservas] disponibilidad", error);
    return store.id === "puerto" ? "weekly" : "no-hours";
  }
}

/** Días concretos con citas si la agenda va por turnos (próximos días de reserva), o null. */
export async function getOpenDatesAction(storeId = "puerto"): Promise<string[] | null> {
  try {
    const provider = await getBookingProvider();
    if (!provider.getOpenDates) return null;
    return await provider.getOpenDates(canaryDate(new Date()), canaryDate(new Date(), site.booking.daysAhead), storeId);
  } catch (error) {
    console.error("[reservas] días con turno", error);
    return null;
  }
}

export type BookingState =
  | { status: "idle" }
  | { status: "error"; errors: FieldErrors; values?: Record<string, string> }
  | {
      status: "ok";
      startsAt: string;
      reason: string;
      name: string;
      storeName: string;
      emailed: boolean;
      eventId?: string;
    };

export async function createAppointmentAction(_prev: BookingState, formData: FormData): Promise<BookingState> {
  // Honeypot: los bots rellenan el campo oculto. Fingimos éxito para no darles pistas.
  if (String(formData.get("website") ?? "") !== "") {
    return { status: "ok", startsAt: String(formData.get("startsAt") ?? ""), reason: "", name: "", storeName: "", emailed: true };
  }

  // Si el límite no se puede comprobar, la reserva sigue: es una protección, no un requisito.
  const limited = await isRateLimited().catch((error) => {
    console.error("[reservas] límite", error);
    return false;
  });
  if (limited) {
    return {
      status: "error",
      errors: { form: "Has hecho demasiados intentos. Espera unos minutos o llámanos." },
    };
  }

  const parsed = appointmentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof FieldErrors;
      errors[key] ??= issue.message;
    }
    // Se devuelven los datos escritos para que el formulario no se vacíe.
    const values = Object.fromEntries(
      ["name", "phone", "email", "notes"].map((k) => [k, String(formData.get(k) ?? "")]),
    );
    return { status: "error", errors, values };
  }

  const v = parsed.data;
  const store = storeById(v.storeId);
  if (!store) return { status: "error", errors: { storeId: "Elige una tienda" } };
  if (!storeBooksOnline(store)) {
    return {
      status: "error",
      errors: { form: "La reserva online de esta tienda aún no está disponible." },
    };
  }
  if (!reasonsForStore(store).includes(v.reason)) {
    return { status: "error", errors: { reason: "Elige un motivo de la lista" } };
  }

  const appointment = {
    storeId: store.id,
    storeName: store.name,
    reason: v.reason,
    startsAt: v.startsAt,
    endsAt: v.endsAt,
    name: v.name,
    phone: v.phone,
    email: v.email,
    notes: v.notes || null,
    consentAt: new Date().toISOString(),
    attribution: marketingTrackingAllowed(parseConsent(String(formData.get("marketing_consent") ?? "")))
      ? cleanAttribution(Object.fromEntries(formData))
      : {},
  };

  let appointmentId = "";
  try {
    const provider = await getBookingProvider();
    if ((await provider.getStoreAvailability?.(store.id)) === "no-hours") {
      return {
        status: "error",
        errors: { form: "Esta tienda aún no tiene horas. Escríbenos por WhatsApp." },
      };
    }
    // La franja tiene que seguir libre en ESA tienda: se comprueba otra vez en el servidor.
    const date = canaryDate(new Date(v.startsAt));
    const free = await provider.getAvailableSlots(date, store.id);
    if (!free.some((s) => s.startsAt === v.startsAt && s.endsAt === v.endsAt)) throw new SlotTakenError();
    appointmentId = (await provider.createAppointment(appointment)).id;
  } catch (error) {
    if (error instanceof SlotTakenError) {
      return { status: "error", errors: { startsAt: "Esa hora se acaba de ocupar. Elige otra, por favor." } };
    }
    console.error("[reservas] crear", error);
    const message =
      error instanceof BookingNotConfiguredError
        ? "La reserva online aún no está activa. Llámanos para pedir cita."
        : "No hemos podido guardar la cita. Inténtalo de nuevo o llámanos.";
    return { status: "error", errors: { form: message } };
  }

  const eventId = bookingEventId(appointmentId);
  await recordConfirmedBooking({
    eventId,
    storeName: store.name,
    email: v.email,
    phone: v.phone,
    attribution: appointment.attribution,
    sessionId: String(formData.get("funnel_session_id") ?? ""),
    marketingConsent: String(formData.get("marketing_consent") ?? ""),
  });

  const emailed = await sendBookingEmails(appointment);
  return {
    status: "ok",
    startsAt: v.startsAt,
    reason: v.reason,
    name: v.name,
    storeName: store.name,
    emailed,
    eventId,
  };
}

/** CAPI + paso final del embudo. Nunca lanza: la cita ya está guardada. */
async function recordConfirmedBooking(input: {
  eventId: string;
  storeName: string;
  email: string;
  phone: string;
  attribution: ReturnType<typeof cleanAttribution>;
  sessionId: string;
  marketingConsent: string;
}) {
  try {
    const headerStore = await headers();
    const cookieStore = await cookies();
    const forwarded = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim();
    const capiInput = {
      appointmentId: input.eventId,
      storeName: input.storeName,
      eventSourceUrl: headerStore.get("referer"),
      marketingConsent: input.marketingConsent,
      email: input.email,
      phone: input.phone,
      fbp: cookieStore.get("_fbp")?.value ?? null,
      fbc: cookieStore.get("_fbc")?.value ?? null,
      clientIp: forwarded || headerStore.get("x-real-ip"),
      userAgent: headerStore.get("user-agent"),
    };
    // No esperar a Meta: la confirmación de la reserva sale antes.
    after(() => {
      void sendScheduleConversion(capiInput);
    });
  } catch (error) {
    console.error("[meta] CAPI tras reserva", error);
  }

  try {
    if (!marketingTrackingAllowed(parseConsent(input.marketingConsent))) return;
    if (!isSessionId(input.sessionId)) return;
    const db = analyticsDb();
    if (!db) return;
    const { error } = await db.from("booking_funnel_events").insert(
      funnelRow({
        sessionId: input.sessionId,
        step: "confirm_booking",
        store: input.storeName,
        attribution: input.attribution,
      }),
    );
    if (error) console.error("[embudo] confirm", error.message);
  } catch (error) {
    console.error("[embudo] confirm", error);
  }
}
