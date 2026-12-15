import type { Metadata } from "next";
import { TeacherDashboard } from "@/features/teacher/teacher-dashboard";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Teacher dashboard" };

export default async function TeacherPage() {
  await requireRole("teacher");
  return <TeacherDashboard />;
}
