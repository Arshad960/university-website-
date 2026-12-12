import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { requireSupabaseConfig } from "./config";

/**
 * Typed Supabase client for Server Components, Route Handlers and Server
 * Actions. It acts as the signed-in user (via cookies), so Row Level Security
 * applies. It does NOT use the service-role key.
 */
export async function createClient() {
  const { url, key } = requireSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Safe to ignore once middleware refreshes sessions (Phase 3).
        }
      },
    },
  });
}
