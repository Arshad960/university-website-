import { Building2, BookOpen, GraduationCap, Users, ClipboardList } from "lucide-react";
import { ChartCard } from "@/components/charts/chart-card";
import { BarChartView } from "@/components/charts/bar-chart-view";
import { LineChartView } from "@/components/charts/line-chart-view";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { DataPendingNotice } from "@/features/dashboard/data-pending-notice";

interface ActivityRow {
  id: string;
  action: string;
  actor: string;
  time: string;
}

const activityColumns: Column<ActivityRow>[] = [
  { key: "action", header: "Action", render: (row) => row.action },
  { key: "actor", header: "By", render: (row) => row.actor },
  { key: "time", header: "When", render: (row) => row.time },
];

// Replaced by a service call once the database exists (Phase 2).
const recentActivity: ActivityRow[] = [];

export function AdminDashboard() {
  return (
    <>
      <PageHeader
        title="Admin dashboard"
        description="University-wide overview of students, staff, courses and published results."
      />

      <DataPendingNotice />

      <StatGrid>
        <StatCard label="Students" value={null} icon={GraduationCap} tone="brand" />
        <StatCard label="Teachers" value={null} icon={Users} tone="sky" />
        <StatCard label="Courses" value={null} icon={BookOpen} tone="emerald" />
        <StatCard label="Departments" value={null} icon={Building2} tone="amber" />
      </StatGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Students by department"
          description="Enrolment across departments"
        >
          <BarChartView
            data={[]}
            xKey="department"
            series={[{ key: "students", label: "Students" }]}
          />
        </ChartCard>
        <ChartCard
          title="Average GPA by semester"
          description="Institution-wide trend"
        >
          <LineChartView
            data={[]}
            xKey="semester"
            series={[{ key: "gpa", label: "Average GPA" }]}
          />
        </ChartCard>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Latest changes made across the system</CardDescription>
        </CardHeader>
        <DataTable
          caption="Recent activity"
          columns={activityColumns}
          rows={recentActivity}
          getRowKey={(row) => row.id}
          emptyIcon={ClipboardList}
          emptyTitle="No activity yet"
          emptyDescription="Actions such as adding students or publishing results will be listed here."
        />
      </Card>
    </>
  );
}
