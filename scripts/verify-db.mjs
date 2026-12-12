// Verifies that .env.local is correct, Supabase is reachable, the SRMS
// migrations are applied, and signed-out visitors cannot read data.
//
// Run:  npm run db:verify
//
// It never prints your keys and only performs read-only requests.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let failures = 0;
const ok = (msg) => console.log(`  PASS  ${msg}`);
const fail = (msg, hint) => {
  failures += 1;
  console.log(`  FAIL  ${msg}`);
  if (hint) console.log(`        -> ${hint}`);
};

console.log("\nSRMS database check\n");

// 1. Environment -------------------------------------------------------
if (!url || !key || url === "your-project-url" || key === "your-publishable-key") {
  fail(
    "Supabase settings not found",
    "Create .env.local from .env.example and fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (PHASE-2-SETUP.md, step 3).",
  );
  finish();
}

let parsedUrl;
try {
  parsedUrl = new URL(url);
  if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost" && parsedUrl.hostname !== "127.0.0.1") {
    throw new Error("not https");
  }
  ok(`Project URL looks valid (${parsedUrl.host})`);
} catch {
  fail("NEXT_PUBLIC_SUPABASE_URL is not a valid URL", "It should look like https://<project-ref>.supabase.co");
  finish();
}

// 2. The key must be the browser-safe one -----------------------------
function jwtRole(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")).role ?? null;
  } catch {
    return null;
  }
}

if (key.startsWith("sb_secret_") || jwtRole(key) === "service_role") {
  fail(
    "A SECRET key is set in a NEXT_PUBLIC_ variable",
    "NEXT_PUBLIC_ values are sent to every visitor's browser. Remove it, rotate that key in the Supabase dashboard, and use the publishable (or anon) key instead.",
  );
  finish();
}
ok(key.startsWith("sb_publishable_") ? "Key is a publishable key" : "Key is not a secret key");

// 3. Reachability and migrations --------------------------------------
const supabase = createClient(url, key, { auth: { persistSession: false } });

try {
  const { data, error } = await supabase.rpc("srms_health");
  if (error) {
    const missing = error.code === "PGRST202" || error.code === "42883";
    fail(
      missing ? "Connected, but the SRMS migrations are not applied" : `Could not call the database: ${error.message}`,
      missing
        ? "Run both SQL files in supabase/migrations, in order (PHASE-2-SETUP.md, step 4)."
        : "Check the URL and key, and that the project is not paused (free projects pause after inactivity).",
    );
  } else {
    ok(`Database reachable and migrations applied (server time ${data.checked_at})`);
  }
} catch (err) {
  fail(`Network error: ${err instanceof Error ? err.message : String(err)}`, "Check your internet connection and the project URL.");
}

// 4. Signed-out visitors must not read data ---------------------------
const tables = [
  "profiles", "academic_years", "classes", "sections", "subjects",
  "teacher_assignments", "student_enrollments", "exams", "exam_subjects",
  "marks", "results",
];

if (failures === 0) {
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select("*").limit(1);
    if (error) {
      // Expected: permission denied for a signed-out visitor.
      ok(`${table}: signed-out access is blocked`);
    } else if ((data ?? []).length === 0) {
      fail(
        `${table}: returned no error to a signed-out visitor`,
        "Access should be denied outright. Re-run supabase/migrations/20261112000002_rls_policies.sql.",
      );
    } else {
      fail(`${table}: signed-out visitors can READ rows`, "Run supabase/migrations/20261112000002_rls_policies.sql immediately.");
    }
  }
}

finish();

function finish() {
  console.log(
    failures === 0
      ? "\nAll checks passed. For the role-based checks run supabase/tests/rls_verification.sql (PHASE-2-SETUP.md, step 6).\n"
      : `\n${failures} check(s) failed.\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}
