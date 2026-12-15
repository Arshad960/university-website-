import type { Metadata } from "next";
import { BadgeCheck, BookOpenCheck, LayoutDashboard } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Logo } from "@/components/ui/logo";
import { LoginForm } from "@/features/auth/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign in" };

const SCOPE = [
  { icon: LayoutDashboard, text: "Separate portals for admins, teachers and students" },
  { icon: BookOpenCheck, text: "Marks entry, grading, GPA and CGPA" },
  { icon: BadgeCheck, text: "Verifiable PDF result cards" },
];

/** Messages for the ?error= codes the middleware and layouts redirect with. */
const NOTICES: Record<string, { variant: "warning" | "danger"; text: string }> = {
  inactive: {
    variant: "danger",
    text: "This account has been deactivated. Please contact an administrator.",
  },
  no_profile: {
    variant: "danger",
    text: "Your account has no profile yet. Please contact an administrator.",
  },
  unavailable: {
    variant: "warning",
    text: "We could not load your account just now. Please try signing in again.",
  },
  config: {
    variant: "warning",
    text: "Supabase is not configured. Add your project URL and key to .env.local (see PHASE-2-SETUP.md).",
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const notice = error ? NOTICES[error] : undefined;
  const configMissing = !isSupabaseConfigured() && error !== "config";

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="absolute -right-24 -top-24 size-96 rounded-full bg-brand-600/30 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-32 -left-16 size-96 rounded-full bg-sky-500/20 blur-3xl"
        />
        <Logo inverted className="relative" />

        <div className="relative max-w-md">
          <h2 className="font-display text-4xl font-extrabold leading-tight tracking-tight">
            Academic results, managed with clarity.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            A single place for departments, teachers and students to handle
            courses, marks and results.
          </p>
          <ul className="mt-8 space-y-4">
            {SCOPE.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-4" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          Final Year Project · Student Result Management System
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Logo className="mb-8 lg:hidden" />

          <h1 className="text-3xl font-bold text-ink">Welcome back</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in to your university account to continue.
          </p>

          {notice && (
            <Alert variant={notice.variant} className="mt-6">
              {notice.text}
            </Alert>
          )}
          {configMissing && (
            <Alert variant="warning" className="mt-6">
              {NOTICES.config.text}
            </Alert>
          )}

          <div className="mt-8">
            <LoginForm next={next} />
          </div>

          <p className="mt-8 text-center text-sm text-ink-muted">
            Accounts are created by your school administrator. Forgot your
            password? Please ask them to reset it.
          </p>
        </div>
      </main>
    </div>
  );
}
