import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, BookOpenCheck, LayoutDashboard } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

const PREVIEW_LINKS = [
  { label: "Admin", href: "/admin" },
  { label: "Teacher", href: "/teacher" },
  { label: "Student", href: "/student" },
];

const SCOPE = [
  { icon: LayoutDashboard, text: "Separate portals for admins, teachers and students" },
  { icon: BookOpenCheck, text: "Marks entry, grading, GPA and CGPA" },
  { icon: BadgeCheck, text: "Verifiable PDF result cards" },
];

export default function LoginPage() {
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

          <div className="mt-8">
            <LoginForm />
          </div>

          <div className="mt-10 rounded-xl border border-dashed border-line bg-white/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Development preview
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Sign-in isn&apos;t built yet. Open the dashboard layouts directly
              (no authentication; removed in Phase 3):
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {PREVIEW_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-brand-700 shadow-sm hover:bg-brand-50"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
