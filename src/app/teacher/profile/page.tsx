import type { Metadata } from "next";
import { ProfileView } from "@/features/profile/profile-view";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Profile" };

export default async function TeacherProfilePage() {
  const profile = await requireRole("teacher");
  return <ProfileView profile={profile} />;
}
