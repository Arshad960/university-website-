"use server";

import { redirect } from "next/navigation";
import { LOGIN_PATH, postLoginPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AuthFormState } from "./types";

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
  if (error?.name === "AuthRetryableFetchError") {
    return "We could not reach the server. Check your connection and try again.";
  }
  // invalid_credentials and everything else: deliberately one generic message.
  return "Invalid email or password.";
}
