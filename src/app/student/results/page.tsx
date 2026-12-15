import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { ResultsView } from "@/features/student/results-view";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { listMyResults } from "@/services";

export const metadata: Metadata = { title: "My results" };

export default async function StudentResultsPage() {
  const profile = await requireRole("student");
  const db = await createClient();
  const results = await listMyResults(db, profile.id);

  return (
    <>
      <PageHeader
        title="My results"
        description="Subject-wise marks and overall results of your published exams."
      />
      <ResultsView results={results} />
    </>
  );
}
