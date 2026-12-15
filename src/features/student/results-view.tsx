import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, formatMarks, formatPercent } from "@/lib/format";
import type {
  ExamResultView,
  OverallResult,
  SubjectMark,
  SubjectOutcome,
} from "@/services/student-portal";

const OUTCOME_BADGE: Record<
  SubjectOutcome,
  { label: string; variant: "success" | "danger" | "warning" | "neutral" }
> = {
  pass: { label: "Pass", variant: "success" },
  fail: { label: "Fail", variant: "danger" },
  absent: { label: "Absent", variant: "warning" },
  pending: { label: "Not entered", variant: "neutral" },
};

const RESULT_BADGE: Record<
  OverallResult["status"],
  { label: string; variant: "success" | "danger" | "warning" | "neutral" }
> = {
  pass: { label: "Pass", variant: "success" },
  fail: { label: "Fail", variant: "danger" },
  withheld: { label: "Withheld", variant: "warning" },
  incomplete: { label: "Incomplete", variant: "neutral" },
};

const subjectColumns: Column<SubjectMark>[] = [
  {
    key: "subject",
    header: "Subject",
    render: (row) => (
      <>
        <span className="font-medium">{row.name}</span>
        <span className="ml-2 text-xs text-ink-muted">{row.code}</span>
      </>
    ),
  },
  { key: "date", header: "Date", render: (row) => formatDate(row.examDate) },
  { key: "obtained", header: "Obtained", render: (row) => formatMarks(row.obtained) },
  { key: "total", header: "Total", render: (row) => formatMarks(row.totalMarks) },
  { key: "percentage", header: "%", render: (row) => formatPercent(row.percentage) },
  {
    key: "outcome",
    header: "Status",
    render: (row) => {
      const badge = OUTCOME_BADGE[row.outcome];
      return <Badge variant={badge.variant}>{badge.label}</Badge>;
    },
  },
];

function examDates(exam: ExamResultView) {
  if (exam.startDate && exam.endDate && exam.startDate !== exam.endDate) {
    return `${formatDate(exam.startDate)} – ${formatDate(exam.endDate)}`;
  }
  return exam.startDate ? formatDate(exam.startDate) : null;
}

function Summary({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-bold text-ink">{children}</dd>
    </div>
  );
}

/** One exam: subject-wise marks and the overall result. */
export function ExamResultCard({ exam }: { exam: ExamResultView }) {
  const dates = examDates(exam);
  const overall = exam.result;

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{exam.name}</CardTitle>
            <CardDescription className="capitalize">
              {exam.examType}
              {dates ? ` · ${dates}` : ""}
            </CardDescription>
          </div>
          {overall && (
            <Badge variant={RESULT_BADGE[overall.status].variant}>
              {RESULT_BADGE[overall.status].label}
            </Badge>
          )}
        </div>
      </CardHeader>

      <DataTable
        caption={`${exam.name} subject-wise marks`}
        columns={subjectColumns}
        rows={exam.subjects}
        getRowKey={(row) => row.examSubjectId}
        emptyIcon={FileText}
        emptyTitle="No subjects listed"
        emptyDescription="Subjects for this exam have not been set up yet."
      />

      <CardContent className="border-t border-line">
        {overall ? (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Summary label="Total marks">{formatMarks(overall.totalMarks)}</Summary>
            <Summary label="Obtained">{formatMarks(overall.obtainedMarks)}</Summary>
            <Summary label="Percentage">{formatPercent(overall.percentage)}</Summary>
            <Summary label="Grade">{overall.grade ?? "—"}</Summary>
            {overall.remarks && (
              <div className="col-span-2 sm:col-span-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Remarks
                </dt>
                <dd className="mt-1 text-sm text-ink">{overall.remarks}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-sm text-ink-muted">
            The overall result for this exam has not been generated yet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** All published exam results. */
export function ResultsView({ results }: { results: ExamResultView[] }) {
  if (results.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={FileText}
          title="No results published yet"
          description="Your results appear here after your school publishes them."
          className="py-16"
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {results.map((exam) => (
        <ExamResultCard key={exam.examId} exam={exam} />
      ))}
    </div>
  );
}
