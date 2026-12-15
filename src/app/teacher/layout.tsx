import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireRole } from "@/lib/auth/session";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  // Server-side check on top of the middleware: signed in, active, right role.
  const profile = await requireRole("teacher");

  return (
    <DashboardShell
      role="teacher"
      user={{ fullName: profile.full_name, email: profile.email }}
    >
      {children}
    </DashboardShell>
  );
}
