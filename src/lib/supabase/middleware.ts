import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseConfig } from "./config";

/**
 * Supabase client for the middleware. It reads the session cookies from the
 * request and, when Supabase refreshes the session, writes the new cookies to
 * the response. Always return `getResponse()` (or copy its cookies onto a
 * redirect) so a refreshed session is not lost.
 *
 * Returns null when Supabase is not configured.
 */
export function createMiddlewareClient(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) return null;

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // Supabase asks for no-cache headers whenever it sets auth cookies.
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  return { supabase, getResponse: () => response };
}
