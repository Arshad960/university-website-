import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Attendance" };

export default async function StudentAttendancePage() {
  await requireRole("student");

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Your attendance summary, with classes attended and missed."
      />
      <Alert variant="info" title="Attendance is not recorded in the system yet">
        The database does not have attendance records, so there are no numbers
        to show. This page will fill in once attendance is added.
      </Alert>
      <Card>
        <EmptyState
          icon={CalendarCheck}
          title="No attendance data"
          description="Total, present and absent classes and your attendance percentage will appear here."
          className="py-16"
        />
      </Card>
    </>
  );
}
