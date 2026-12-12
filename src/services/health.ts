import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { DbClient } from "./base";

export type ConnectionStatus =
  | { ok: true; checkedAt: string }
  | { ok: false; reason: "not_configured" | "unreachable" | "schema_missing"; message: string };

/**
 * Confirms the app can reach Supabase and that the SRMS migrations have been
 * applied. Calls `public.srms_health()`, which exposes no data.
 */
export async function checkDatabaseConnection(db: DbClient): Promise<ConnectionStatus> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      reason: "not_configured",
      message:
        "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing in .env.local.",
    };
  }

  const { data, error } = await db.rpc("srms_health");

  if (error) {
    // PostgREST reports a missing function as PGRST202 (or 404).
    const missing = error.code === "PGRST202" || error.code === "42883";
    return {
      ok: false,
      reason: missing ? "schema_missing" : "unreachable",
      message: missing
        ? "Connected, but the SRMS migrations have not been run yet."
        : error.message,
    };
  }

  return { ok: true, checkedAt: data.checked_at };
}
