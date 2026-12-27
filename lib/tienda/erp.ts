import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Cliente del ERP (inventario). Solo servidor, service role. */
export function erpAdmin(): SupabaseClient | null {
  const url = process.env.ERP_SUPABASE_URL?.trim();
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}
