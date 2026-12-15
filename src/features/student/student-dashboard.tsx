import { Award, BookOpen, CalendarCheck, TrendingUp, FileText } from "lucide-react";
import { BarChartView } from "@/components/charts/bar-chart-view";
import { ChartCard } from "@/components/charts/chart-card";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InfoList } from "@/components/ui/info-list";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { formatDate, formatPercent } from "@/lib/format";
import type { CurrentProfile } from "@/lib/auth/session";
import type { ExamResultView, MyEnrollment } from "@/services/student-portal";
import { ExamResultCard } from "./results-view";

interface ActivityRow {
  id: string;
  title: string;
  when: string;
}

const activityColumns: Column<ActivityRow>[] = [
  { key: "title", header: "Activity", render: (row) => row.title },
  { key: "when", header: "Date", render: (row) => row.when },
];

interface StudentDashboardProps {
  profile: CurrentProfile;
  enrollment: MyEnrollment | null;
  /** null when the student has no enrollment. */
  subjectCount: number | null;
  results: ExamResultView[];
}

export function StudentDashboard({
  profile,
  enrollment,
  subjectCount,
  results,
}: StudentDashboardProps) {
  const latest = results[0] ?? null;
  const latestOverall = latest?.result ?? null;

  const chartData = results
    .filter((exam) => exam.result)
    .map((exam) => ({
      exam: exam.name,
      percentage: Number(exam.result!.percentage.toFixed(1)),
    }))
    .reverse(); // oldest to newest

  const activity: ActivityRow[] = results.slice(0, 5).map((exam) => ({
    id: exam.examId,
    title: `Result published: ${exam.name}`,
    when: formatDate(exam.publishedAt),
  }));

  return (
    <>
      <PageHeader
        title="Student dashboard"
        description={`Welcome back, ${profile.full_name}.`}
      />

      {enrollment ? (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Your enrollment</CardTitle>
            <CardDescription>Your class details for the current academic year</CardDescription>
          </CardHeader>
          <CardContent className="pt-0 sm:pt-0">
            <InfoList
              className="sm:grid-cols-3"
              items={[
                { label: "Name", value: profile.full_name },
                { label: "Student ID", value: profile.registration_no },
                { label: "Roll number", value: enrollment.rollNo },
                { label: "Class", value: enrollment.class.name },
                { label: "Section", value: enrollment.section?.name },
                { label: "Academic year", value: enrollment.academicYear.name },
              ]}
            />
          </CardContent>
        </Card>
      ) : (
        <Alert variant="info" title="You are not enrolled in a class yet">
          Your class, subjects and results appear here once an administrator
          enrolls you. If you think this is a mistake, please contact the school office.
        </Alert>
      )}

      <StatGrid>
        <StatCard
          label="Subjects"
          value={subjectCount}
          icon={BookOpen}
          tone="brand"
          hint={subjectCount === 0 ? "No exams set for your class yet" : "In your class"}
        />
        <StatCard
          label="Latest result"
          value={latestOverall ? formatPercent(latestOverall.percentage) : null}
          icon={FileText}
          tone="emerald"
          hint={latest ? latest.name : "No results published yet"}
        />
        <StatCard
          label="GPA"
          value={latestOverall?.gpa ?? null}
          icon={Award}
          tone="amber"
          hint={
            latestOverall?.gpa != null
              ? "From your latest result"
              : "Not available · CGPA is not calculated yet"
          }
        />
        <StatCard
          label="Attendance"
          value={null}
          icon={CalendarCheck}
          tone="sky"
          hint="Not recorded in the system yet"
        />
      </StatGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Percentage by exam" description="Your overall result in each published exam">
          <BarChartView
            data={chartData}
            xKey="exam"
            series={[{ key: "percentage", label: "Percentage" }]}
            emptyTitle="No results yet"
            emptyDescription="This chart fills in after your first result is published."
          />
        </ChartCard>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Your latest academic updates</CardDescription>
          </CardHeader>
          <DataTable
            caption="Recent academic activity"
            columns={activityColumns}
            rows={activity}
            getRowKey={(row) => row.id}
            emptyIcon={TrendingUp}
            emptyTitle="No activity yet"
            emptyDescription="Published results will be listed here."
          />
        </Card>
      </div>

      {latest ? (
        <section aria-labelledby="latest-result-heading" className="space-y-3">
          <h2 id="latest-result-heading" className="text-lg font-semibold text-ink">
            Latest result
          </h2>
          <ExamResultCard exam={latest} />
        </section>
      ) : (
        <Card>
          <EmptyState
            icon={FileText}
            title="No results published yet"
            description="Your latest result appears here after your school publishes it."
          />
        </Card>
      )}
    </>
  );
}
