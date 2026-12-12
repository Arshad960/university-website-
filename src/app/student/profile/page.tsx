import type { Metadata } from "next";
import { ProfileView } from "@/features/profile/profile-view";

export const metadata: Metadata = { title: "Profile" };

export default function StudentProfilePage() {
  return <ProfileView role="student" />;
}
