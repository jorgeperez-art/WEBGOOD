import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { canaryDate } from "@/lib/booking/time";
import { getBookingProvider } from "@/lib/booking/provider";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Diagnóstico de solo lectura. No crea ni borra citas.
 * Cerrado (404) mientras ESTADO_RESERVAS_SECRET no esté definido.
 * Con el secreto: Authorization: Bearer <ESTADO_RESERVAS_SECRET>
 */
export async function GET(request: Request) {
  await connection();
  if (!authorized(request)) {
    return NextResponse.json({ ok: false }, { status: 404, headers: { "cache-control": "no-store" } });
  }
  const env = {
    BOOKING_PROVIDER: process.env.BOOKING_PROVIDER ?? null,
    SUPABASE_URL: Boolean(process.env.SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    SUPABASE_SECRET_KEY: Boolean(process.env.SUPABASE_SECRET_KEY),
    ERP_SUPABASE_URL: Boolean(process.env.ERP_SUPABASE_URL),
    ERP_SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.ERP_SUPABASE_SERVICE_ROLE_KEY),
    RATE_LIMIT_SALT: Boolean(process.env.RATE_LIMIT_SALT),
    RESEND_API_KEY: Boolean(process.env.RESEND_API_KEY?.trim()),
    EMAIL_FROM: process.env.EMAIL_FROM?.trim() || null,
    EMAIL_NOTIFY_TO_cuantos: (process.env.EMAIL_NOTIFY_TO ?? "").split(/[,;\s]+/).filter((a) => a.includes("@")).length,
  };
  // Datos no secretos para comprobar que la URL y la clave del ERP son del mismo proyecto.
  const erpKey = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const erp = {
    proyecto: process.env.ERP_SUPABASE_URL?.trim().match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null,
    tipoClave: erpKey.startsWith("sb_secret_")
      ? "secret"
      : erpKey.startsWith("sb_publishable_")
        ? "publishable (no vale)"
        : erpKey.startsWith("eyJ")
          ? jwtRole(erpKey)
          : erpKey
            ? "desconocido"
            : null,
    proyectoClave: erpKey.startsWith("eyJ") ? jwtRef(erpKey) : null,
    espaciosAlPegar: (process.env.ERP_SUPABASE_SERVICE_ROLE_KEY ?? "") !== erpKey,
  };
  try {
    const provider = await getBookingProvider();
    const date = canaryDate(new Date(), 1);
    const slots = await provider.getAvailableSlots(date);
    // La base propia de la web solo guarda el límite de intentos.
    let web = "ok";
    try {
      const { error } = await supabaseAdmin().from("booking_attempts").select("id", { count: "exact", head: true });
      if (error) web = `error: ${error.message}`;
    } catch (error) {
      web = `error: ${(error as Error).message}`;
    }
    // Comprueba que existen las columnas que la web rellena al reservar.
    let columnasAgenda = "ok";
    if (process.env.ERP_SUPABASE_URL) {
      const { createClient } = await import("@supabase/supabase-js");
      const { error } = await createClient(process.env.ERP_SUPABASE_URL.trim(), erpKey, {
        auth: { persistSession: false },
      })
        .from("appointments")
        .select("patient_id, type, status, notes, date, time_start, time_end")
        .limit(1);
      if (error) columnasAgenda = `error: ${error.message}`;
    }
    // ?reservas=1 lista las últimas reservas web guardadas en la agenda (solo fecha, hora y estado).
    const reservasWeb =
      new URL(request.url).searchParams.has("reservas") && process.env.ERP_SUPABASE_URL
        ? await (await import("@/lib/booking/erp-provider")).erpWebBookings()
        : undefined;
    // ?tablas=1 lista las tablas y columnas de la agenda (sin datos).
    const tablas = new URL(request.url).searchParams.has("tablas")
      ? await (await import("@/lib/booking/erp-provider")).erpTables()
      : undefined;
    // De dónde sale el horario de reserva: la agenda de la app ("erp") o site.ts ("site").
    const horario = process.env.ERP_SUPABASE_URL
      ? await (await import("@/lib/booking/erp-provider")).erpHours()
      : undefined;
    // Turnos del mes (Configuración → Agenda en la app): null = se usa el horario semanal.
    const turnos = process.env.ERP_SUPABASE_URL
      ? await (await import("@/lib/booking/erp-provider"))
          .erpShifts(canaryDate(new Date()), canaryDate(new Date(), 15))
          .then((list) => (list ? { porTurnos: true, diasConTurno: [...new Set(list.map((s) => s.date))].length } : { porTurnos: false }))
          .catch((e: Error) => ({ error: e.message }))
      : undefined;
    return NextResponse.json({ ok: true, env, erp, web, columnasAgenda, reservasWeb, tablas, horario, turnos, prueba: { dia: date, horasLibres: slots.length } });
  } catch (error) {
    const e = error as { name?: string; message?: string; code?: string; hint?: string };
    return NextResponse.json(
      { ok: false, env, erp, error: { tipo: e.name, codigo: e.code ?? null, mensaje: e.message, pista: e.hint ?? null } },
      // 200 para que el diagnóstico se pueda leer desde cualquier herramienta; el fallo va en `ok`.
      { headers: { "cache-control": "no-store" } },
    );
  }
}

/** El secreto no viaja en la url. Si falta o no coincide, la ruta parece inexistente. */
function authorized(request: Request): boolean {
  const secret = process.env.ESTADO_RESERVAS_SECRET?.trim() ?? "";
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!secret || !token || token.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

function jwtPayload(token: string): { role?: string; ref?: string } {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  } catch {
    return {};
  }
}
const jwtRole = (token: string) => `jwt ${jwtPayload(token).role ?? "?"}`;
const jwtRef = (token: string) => jwtPayload(token).ref ?? null;
