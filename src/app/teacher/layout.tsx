import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <DashboardShell role="teacher">{children}</DashboardShell>;
}
