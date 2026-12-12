/**
 * Reads the public Supabase settings from the environment.
 *
 * Supabase now calls the browser-safe key the "publishable key"
 * (sb_publishable_...). Older projects have an "anon" key (a long JWT).
 * Both work the same way here, so either variable is accepted.
 *
 * NEXT_PUBLIC_* variables must be referenced literally (no process.env[name])
 * so Next.js can inline them into the browser bundle.
 *
 * NEVER put the secret / service_role key in a NEXT_PUBLIC_ variable.
 */
export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured() {
  return getSupabaseConfig() !== null;
}

export function requireSupabaseConfig() {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see PHASE-2-SETUP.md).",
    );
  }
  return config;
}
