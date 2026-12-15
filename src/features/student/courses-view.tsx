import { BookOpen } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { InfoList } from "@/components/ui/info-list";
import { formatMarks } from "@/lib/format";
import type { MyEnrollment, MySubject } from "@/services/student-portal";

const columns: Column<MySubject>[] = [
  { key: "code", header: "Code", render: (row) => <span className="font-medium">{row.code}</span> },
  { key: "name", header: "Subject", render: (row) => row.name },
  {
    key: "credit",
    header: "Credit hours",
    render: (row) => formatMarks(row.creditHours),
  },
  { key: "exams", header: "Exams", render: (row) => row.examCount },
];

export function CoursesView({
  enrollment,
  subjects,
}: {
  enrollment: MyEnrollment | null;
  subjects: MySubject[];
}) {
  if (!enrollment) {
    return (
      <Alert variant="info" title="You are not enrolled in a class yet">
        Your subjects appear here once an administrator enrolls you in a class.
      </Alert>
    );
  }

  return (
    <>
      <Card>
        <CardContent>
          <InfoList
            className="sm:grid-cols-3"
            items={[
              { label: "Class", value: enrollment.class.name },
              { label: "Section", value: enrollment.section?.name },
              { label: "Academic year", value: enrollment.academicYear.name },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Subjects</CardTitle>
          <CardDescription>
            Subjects included in the exams for your class this year
          </CardDescription>
        </CardHeader>
        <DataTable
          caption="Your subjects"
          columns={columns}
          rows={subjects}
          getRowKey={(row) => row.subjectId}
          emptyIcon={BookOpen}
          emptyTitle="No subjects yet"
          emptyDescription="Subjects appear here once exams are set up for your class."
        />
      </Card>
    </>
  );
}
