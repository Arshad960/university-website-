import type { Metadata } from "next";
import { AdminDashboard } from "@/features/admin/admin-dashboard";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Admin dashboard" };

export default async function AdminPage() {
  await requireRole("admin");
  return <AdminDashboard />;
}
