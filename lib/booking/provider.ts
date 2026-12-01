import { supabaseEnv } from "@/lib/supabase/env";
import type { AppointmentInput, Slot } from "./types";

/**
 * La web solo habla con esta interfaz. "erp" guarda las citas en la agenda de
 * goodview-erp; "supabase" en la base de datos propia de la web.
 * Cambiar de Supabase a Cal.com es
 * cambiar BOOKING_PROVIDER, sin tocar el asistente ni los Server Actions.
 */
export interface BookingProvider {
  getAvailableSlots(date: string): Promise<Slot[]>;
  /** Días de la semana con horario (0 = lunes). Si falta, se usan los de site.ts. */
  getOpenWeekdays?(): Promise<number[]>;
  /** Días concretos con citas ("YYYY-MM-DD") si la agenda va por turnos; null si manda el horario semanal. */
  getOpenDates?(from: string, to: string): Promise<string[] | null>;
  /** Lanza SlotTakenError si la franja se ha ocupado mientras tanto. */
  createAppointment(input: AppointmentInput): Promise<{ id: string }>;
}

export class SlotTakenError extends Error {
  constructor() {
    super("La franja ya está ocupada");
  }
}

export class BookingNotConfiguredError extends Error {}


export async function getBookingProvider(): Promise<BookingProvider> {
  const choice =
    process.env.BOOKING_PROVIDER ??
    (process.env.ERP_SUPABASE_URL ? "erp" : supabaseEnv().url ? "supabase" : "demo");
  switch (choice) {
    case "supabase":
      return (await import("./supabase-provider")).supabaseProvider;
    case "erp":
      return (await import("./erp-provider")).erpProvider;
    case "calcom":
      return (await import("./calcom-provider")).calcomProvider;
    case "demo":
      if (process.env.NODE_ENV === "production" && process.env.BOOKING_PROVIDER !== "demo") {
        throw new BookingNotConfiguredError("Faltan las variables de Supabase");
      }
      return (await import("./demo-provider")).demoProvider;
    default:
      throw new BookingNotConfiguredError(`BOOKING_PROVIDER desconocido: ${choice}`);
  }
}
