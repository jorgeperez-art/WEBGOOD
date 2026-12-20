import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Cliente de servidor para el embudo. Prefiere la agenda (donde están las citas
 * de producción) y, si no, la base propia de la web. Siempre service role:
 * RLS puede quedarse sin políticas públicas.
 */
export function analyticsDb(): SupabaseClient | null {
  const erpUrl = process.env.ERP_SUPABASE_URL?.trim();
  const erpKey = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (erpUrl && erpKey) {
    return createClient(erpUrl, erpKey, { auth: { persistSession: false } });
  }
  const { url, key } = supabaseEnv();
  if (url && key) {
    return createClient(url, key, { auth: { persistSession: false } });
  }
  return null;
}
