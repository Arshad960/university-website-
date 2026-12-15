"use server";

import { redirect } from "next/navigation";
import { LOGIN_PATH, parsePortal, postLoginPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AuthFormState } from "./types";

const PORTAL_NAME = { admin: "an admin", teacher: "a teacher", student: "a student" } as const;
const PORTAL_NAME_SHORT = { admin: "Admin", teacher: "Teacher", student: "Student" } as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sign in with email and password.
 *
 * Wrong email and wrong password produce the same message so the form cannot
 * be used to discover which email addresses have accounts. Only after the
 * password is accepted do we check the profile (active, has a role).
 */
export async function signIn(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = formData.get("next");
  const portal = parsePortal(String(formData.get("portal") ?? ""));

  const fieldErrors: NonNullable<AuthFormState["fieldErrors"]> = {};
  if (!email) fieldErrors.email = "Enter your email address.";
  else if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "Enter a valid email address.";
  if (!password) fieldErrors.password = "Enter your password.";
  if (fieldErrors.email || fieldErrors.password) return { fieldErrors, email };

  if (!isSupabaseConfigured()) {
    return {
      email,
      error:
        "Sign-in is unavailable because Supabase is not configured. Check .env.local (see PHASE-2-SETUP.md).",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    // Log the error CODE only (never the password or keys) so a wrong key or
    // URL can be told apart from a wrong password in the Vercel function logs.
    if (error) console.error("[signIn] Supabase Auth error:", error.status, error.code ?? error.name);
    return { email, error: describeSignInError(error) };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut();
    return {
      email,
      error: "We could not load your account. Please try again in a moment.",
    };
  }

  if (!profile) {
    await supabase.auth.signOut();
    return {
      email,
      error: "Your account has no profile yet. Please contact an administrator.",
    };
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return {
      email,
      error: "This account has been deactivated. Please contact an administrator.",
    };
  }

  // Each portal only admits its own role.
  if (profile.role !== portal) {
    await supabase.auth.signOut();
    return {
      email,
      error: `This account is not ${PORTAL_NAME[portal]}. Choose the ${PORTAL_NAME_SHORT[profile.role]} portal above to sign in.`,
    };
  }

  // redirect() throws to end the action, so it must stay outside any try/catch.
  redirect(postLoginPath(profile.role, typeof next === "string" ? next : null));
}

/** End the session and return to the sign-in page. */
export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect(LOGIN_PATH);
}

function describeSignInError(error: { code?: string; status?: number; name?: string } | null) {
  if (error?.status === 429 || error?.code === "over_request_rate_limit") {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (error?.code === "email_not_confirmed") {
    return "Please confirm your email address before signing in.";
  }
  if (
    error?.code === "invalid_api_key" ||
    error?.code === "no_api_key" ||
    error?.status === 401 ||
    error?.status === 404
  ) {
    return "Sign-in is not set up correctly (the Supabase URL or key is wrong). Please contact the site administrator.";
  }
  if (error?.name === "AuthRetryableFetchError") {
    return "We could not reach the server. Check your connection and try again.";
  }
  // Same wording for a wrong email and a wrong password (no account discovery).
  // The short code is safe to show and tells a real credentials failure apart
  // from other problems.
  const code = error?.code ?? error?.name;
  return code ? `Invalid email or password. (${code})` : "Invalid email or password.";
}
