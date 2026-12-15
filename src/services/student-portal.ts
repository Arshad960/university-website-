import type { Tables } from "@/types/database";
import { unwrap, type DbClient } from "./base";

/**
 * Read-only data for the student pages.
 *
 * Every function takes the student's id and the signed-in user's Supabase
 * client. The id always comes from the verified session, never from a URL or
 * form, and Row Level Security in the database independently limits every
 * query to that student's own rows.
 */

// ---- Enrollment (class, section, academic year) -----------------------

export interface MyEnrollment {
  id: string;
  rollNo: string | null;
  status: Tables<"student_enrollments">["status"];
  class: { id: string; name: string };
  section: { id: string; name: string } | null;
  academicYear: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
  };
}

interface RawEnrollment {
  id: string;
  roll_no: string | null;
  status: Tables<"student_enrollments">["status"];
  classes: { id: string; name: string } | null;
  sections: { id: string; name: string } | null;
  academic_years: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
  } | null;
}

/** All of the student's enrollments, newest academic year first. */
export async function getMyEnrollments(
  db: DbClient,
  studentId: string,
): Promise<MyEnrollment[]> {
  const rows = unwrap(
    await db
      .from("student_enrollments")
      .select(
        "id, roll_no, status, classes(id, name), sections(id, name), academic_years(id, name, start_date, end_date, is_current)",
      )
      .eq("student_id", studentId),
  ) as unknown as RawEnrollment[];

  return rows
    .flatMap((row) =>
      row.classes && row.academic_years
        ? [
            {
              id: row.id,
              rollNo: row.roll_no,
              status: row.status,
              class: row.classes,
              section: row.sections,
              academicYear: {
                id: row.academic_years.id,
                name: row.academic_years.name,
                startDate: row.academic_years.start_date,
                endDate: row.academic_years.end_date,
                isCurrent: row.academic_years.is_current,
              },
            } satisfies MyEnrollment,
          ]
        : [],
    )
    .sort((a, b) => b.academicYear.startDate.localeCompare(a.academicYear.startDate));
}

/** The enrollment in the current academic year, otherwise the most recent one. */
export function pickCurrentEnrollment(enrollments: MyEnrollment[]): MyEnrollment | null {
  return enrollments.find((e) => e.academicYear.isCurrent) ?? enrollments[0] ?? null;
}

// ---- Subjects ----------------------------------------------------------

export interface MySubject {
  subjectId: string;
  code: string;
  name: string;
  creditHours: number | null;
  /** How many of the class's exams include this subject. */
  examCount: number;
}

interface RawExamSubject {
  subject_id: string;
  subjects: {
    id: string;
    code: string;
    name: string;
    credit_hours: number | null;
  } | null;
}

/**
 * The subjects of the student's class in an academic year.
 *
 * The database has no separate "student takes subject" table, so subjects are
 * the ones included in the exams set for the student's class and year.
 */
export async function listMySubjects(
  db: DbClient,
  enrollment: MyEnrollment,
): Promise<MySubject[]> {
  const rows = unwrap(
    await db
      .from("exam_subjects")
      .select(
        "subject_id, subjects(id, code, name, credit_hours), exams!inner(academic_year_id, class_id)",
      )
      .eq("exams.academic_year_id", enrollment.academicYear.id)
      .eq("exams.class_id", enrollment.class.id),
  ) as unknown as RawExamSubject[];

  const bySubject = new Map<string, MySubject>();
  for (const row of rows) {
    if (!row.subjects) continue;
    const existing = bySubject.get(row.subject_id);
    if (existing) {
      existing.examCount += 1;
    } else {
      bySubject.set(row.subject_id, {
        subjectId: row.subject_id,
        code: row.subjects.code,
        name: row.subjects.name,
        creditHours: row.subjects.credit_hours,
        examCount: 1,
      });
    }
  }

  return [...bySubject.values()].sort((a, b) => a.code.localeCompare(b.code));
}

// ---- Exam results ------------------------------------------------------

export type SubjectOutcome = "pass" | "fail" | "absent" | "pending";

export interface SubjectMark {
  examSubjectId: string;
  code: string;
  name: string;
  totalMarks: number;
  passingMarks: number;
  /** null when absent or not yet entered. */
  obtained: number | null;
  /** obtained / total * 100, or null without marks. */
  percentage: number | null;
  examDate: string | null;
  outcome: SubjectOutcome;
}

export interface OverallResult {
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  /** Stored by the school's result process; not calculated here. */
  grade: string | null;
  gpa: number | null;
  status: Tables<"results">["result_status"];
  remarks: string | null;
}

export interface ExamResultView {
  examId: string;
  name: string;
  examType: Tables<"exams">["exam_type"];
  startDate: string | null;
  endDate: string | null;
  publishedAt: string | null;
  subjects: SubjectMark[];
  /** null until the overall result has been generated for this exam. */
  result: OverallResult | null;
}

interface RawExamSubjectRow {
  id: string;
  exam_id: string;
  total_marks: number;
  passing_marks: number;
  exam_date: string | null;
  subjects: { id: string; code: string; name: string } | null;
}

/**
 * The student's published exams with subject-wise marks and the overall
 * result. Row Level Security only returns marks and results for exams an
 * administrator has published, and only the student's own.
 */
export async function listMyResults(
  db: DbClient,
  studentId: string,
): Promise<ExamResultView[]> {
  const [examsResult, examSubjectsResult, marksResult, resultsResult] = await Promise.all([
    db
      .from("exams")
      .select("id, name, exam_type, start_date, end_date, published_at")
      .eq("results_published", true),
    db
      .from("exam_subjects")
      .select("id, exam_id, total_marks, passing_marks, exam_date, subjects(id, code, name)"),
    db
      .from("marks")
      .select("exam_subject_id, marks_obtained, is_absent")
      .eq("student_id", studentId),
    db.from("results").select("*").eq("student_id", studentId),
  ]);

  const exams = unwrap(examsResult);
  const examSubjects = unwrap(examSubjectsResult) as unknown as RawExamSubjectRow[];
  const marks = unwrap(marksResult);
  const results = unwrap(resultsResult);

  const markBySubject = new Map(marks.map((m) => [m.exam_subject_id, m]));
  const resultByExam = new Map(results.map((r) => [r.exam_id, r]));

  const views: ExamResultView[] = exams.map((exam) => {
    const subjects: SubjectMark[] = examSubjects
      .filter((es) => es.exam_id === exam.id && es.subjects)
      .map((es) => {
        const mark = markBySubject.get(es.id);
        const obtained = mark && !mark.is_absent ? mark.marks_obtained : null;
        const outcome: SubjectOutcome = !mark
          ? "pending"
          : mark.is_absent
            ? "absent"
            : obtained === null
              ? "pending"
              : obtained >= es.passing_marks
                ? "pass"
                : "fail";

        return {
          examSubjectId: es.id,
          code: es.subjects!.code,
          name: es.subjects!.name,
          totalMarks: es.total_marks,
          passingMarks: es.passing_marks,
          obtained,
          percentage: obtained === null ? null : (obtained / es.total_marks) * 100,
          examDate: es.exam_date,
          outcome,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code));

    const row = resultByExam.get(exam.id);
    return {
      examId: exam.id,
      name: exam.name,
      examType: exam.exam_type,
      startDate: exam.start_date,
      endDate: exam.end_date,
      publishedAt: exam.published_at,
      subjects,
      result: row
        ? {
            totalMarks: row.total_marks,
            obtainedMarks: row.obtained_marks,
            percentage: row.percentage,
            grade: row.grade,
            gpa: row.gpa,
            status: row.result_status,
            remarks: row.remarks,
          }
        : null,
    };
  });

  // Newest published first.
  return views.sort((a, b) => {
    const byPublished = (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
    return byPublished !== 0 ? byPublished : a.name.localeCompare(b.name);
  });
}
