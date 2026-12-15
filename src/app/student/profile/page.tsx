import type { Metadata } from "next";
import { ProfileView } from "@/features/profile/profile-view";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getMyEnrollments, pickCurrentEnrollment } from "@/services";

export const metadata: Metadata = { title: "Profile" };

export default async function StudentProfilePage() {
  const profile = await requireRole("student");
  const db = await createClient();
  const enrollment = pickCurrentEnrollment(await getMyEnrollments(db, profile.id));

  return <ProfileView profile={profile} enrollment={enrollment} />;
}
