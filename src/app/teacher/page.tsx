import type { Metadata } from "next";
import { TeacherDashboard } from "@/features/teacher/teacher-dashboard";

export const metadata: Metadata = { title: "Teacher dashboard" };

export default function TeacherPage() {
  return <TeacherDashboard />;
}
