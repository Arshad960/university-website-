import type { Metadata } from "next";
import { StudentDashboard } from "@/features/student/student-dashboard";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  getMyEnrollments,
  listMyResults,
  listMySubjects,
  pickCurrentEnrollment,
} from "@/services";

export const metadata: Metadata = { title: "Student dashboard" };

export default async function StudentPage() {
  const profile = await requireRole("student");
  const db = await createClient();

  const enrollment = pickCurrentEnrollment(await getMyEnrollments(db, profile.id));
  const [subjects, results] = await Promise.all([
    enrollment ? listMySubjects(db, enrollment) : Promise.resolve(null),
    listMyResults(db, profile.id),
  ]);

  return (
    <StudentDashboard
      profile={profile}
      enrollment={enrollment}
      subjectCount={subjects ? subjects.length : null}
      results={results}
    />
  );
}
