import type { Metadata } from "next";
import { CoursesView } from "@/features/student/courses-view";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getMyEnrollments, listMySubjects, pickCurrentEnrollment } from "@/services";

export const metadata: Metadata = { title: "My courses" };

export default async function StudentCoursesPage() {
  const profile = await requireRole("student");
  const db = await createClient();

  const enrollment = pickCurrentEnrollment(await getMyEnrollments(db, profile.id));
  const subjects = enrollment ? await listMySubjects(db, enrollment) : [];

  return (
    <>
      <PageHeader
        title="My courses"
        description="The subjects of your class for this academic year."
      />
      <CoursesView enrollment={enrollment} subjects={subjects} />
    </>
  );
}
