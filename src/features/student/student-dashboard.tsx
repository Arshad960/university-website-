import { Award, CalendarCheck, FileText, TrendingUp } from "lucide-react";
import { ChartCard } from "@/components/charts/chart-card";
import { LineChartView } from "@/components/charts/line-chart-view";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { DataPendingNotice } from "@/features/dashboard/data-pending-notice";

interface ResultRow {
  id: string;
  course: string;
  marks: number;
  grade: string;
}

const resultColumns: Column<ResultRow>[] = [
  { key: "course", header: "Course", render: (row) => row.course },
  { key: "marks", header: "Marks", render: (row) => row.marks },
  { key: "grade", header: "Grade", render: (row) => row.grade },
];

// Replaced by a service call once the database exists (Phase 2).
const latestResults: ResultRow[] = [];

export function StudentDashboard() {
  return (
    <>
      <PageHeader
        title="Student dashboard"
        description="Your results, GPA progress and attendance in one place."
      />

      <DataPendingNotice />

      <StatGrid>
        <StatCard label="CGPA" value={null} icon={Award} tone="brand" />
        <StatCard label="Semester GPA" value={null} icon={TrendingUp} tone="emerald" />
        <StatCard label="Attendance" value={null} icon={CalendarCheck} tone="sky" />
        <StatCard label="Published results" value={null} icon={FileText} tone="amber" />
      </StatGrid>

      <ChartCard title="GPA by semester" description="Your academic progress over time">
        <LineChartView
          data={[]}
          xKey="semester"
          series={[{ key: "gpa", label: "GPA" }]}
        />
      </ChartCard>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Latest results</CardTitle>
          <CardDescription>Most recently published course results</CardDescription>
        </CardHeader>
        <DataTable
          caption="Latest results"
          columns={resultColumns}
          rows={latestResults}
          getRowKey={(row) => row.id}
          emptyIcon={FileText}
          emptyTitle="No results published"
          emptyDescription="Your results will appear here once your teachers publish them."
        />
      </Card>
    </>
  );
}
