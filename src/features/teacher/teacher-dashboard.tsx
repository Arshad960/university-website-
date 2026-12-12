import { BookOpen, ClipboardList, GraduationCap, PenLine } from "lucide-react";
import { BarChartView } from "@/components/charts/bar-chart-view";
import { ChartCard } from "@/components/charts/chart-card";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { DataPendingNotice } from "@/features/dashboard/data-pending-notice";

interface CourseRow {
  id: string;
  code: string;
  title: string;
  semester: string;
  students: number;
}

const courseColumns: Column<CourseRow>[] = [
  { key: "code", header: "Code", render: (row) => row.code },
  { key: "title", header: "Course", render: (row) => row.title },
  { key: "semester", header: "Semester", render: (row) => row.semester },
  { key: "students", header: "Students", render: (row) => row.students },
];

// Replaced by a service call once the database exists (Phase 2).
const assignedCourses: CourseRow[] = [];

export function TeacherDashboard() {
  return (
    <>
      <PageHeader
        title="Teacher dashboard"
        description="Your courses, pending marks entry and class performance at a glance."
      />

      <DataPendingNotice />

      <StatGrid>
        <StatCard label="My courses" value={null} icon={BookOpen} tone="brand" />
        <StatCard label="Students taught" value={null} icon={GraduationCap} tone="sky" />
        <StatCard label="Marks to enter" value={null} icon={PenLine} tone="amber" />
        <StatCard label="Open assignments" value={null} icon={ClipboardList} tone="emerald" />
      </StatGrid>

      <ChartCard
        title="Average marks by course"
        description="How each of your classes is performing"
      >
        <BarChartView
          data={[]}
          xKey="course"
          series={[{ key: "average", label: "Average marks" }]}
        />
      </ChartCard>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Assigned courses</CardTitle>
          <CardDescription>Courses you are teaching this semester</CardDescription>
        </CardHeader>
        <DataTable
          caption="Assigned courses"
          columns={courseColumns}
          rows={assignedCourses}
          getRowKey={(row) => row.id}
          emptyIcon={BookOpen}
          emptyTitle="No courses assigned"
          emptyDescription="Courses assigned to you by the administrator will appear here."
        />
      </Card>
    </>
  );
}
