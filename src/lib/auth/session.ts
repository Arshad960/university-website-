import { cache } from "react";
import { redirect } from "next/navigation";
import { HOME_PATH, LOGIN_PATH, type Role } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type CurrentProfile = Tables<"profiles">;

/**
 * The signed-in user's profile, or null when signed out.
 *
 * Uses `auth.getUser()`, which asks the Supabase Auth server to validate the
 * session; the cookie alone is never trusted. Cached per request, so calling
 * it from a layout and a page costs one lookup.
 */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error(`Could not load your profile: ${error.message}`);
  return data;
});

/**
 * Use at the top of a protected layout or page. Returns the profile only if
 * the visitor is signed in, active and has the required role; otherwise it
 * redirects (and never returns).
 */
export async function requireRole(role: Role): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();

  if (!profile) redirect(LOGIN_PATH);

  // Row Level Security lets users read their own profile even when
  // deactivated, so the active flag must be checked here explicitly.
  if (!profile.is_active) redirect(`${LOGIN_PATH}?error=inactive`);

  if (profile.role !== role) redirect(HOME_PATH[profile.role]);

  return profile;
}
