import type { Tables } from "@/types/database";
import { unwrap, type DbClient } from "./base";

export type Mark = Tables<"marks">;

/** One student's mark as submitted from a marks-entry form. */
export interface MarkInput {
  studentId: string;
  /** Leave null when the student was absent or the mark is not entered yet. */
  marksObtained: number | null;
  isAbsent?: boolean;
  remarks?: string | null;
}

/**
 * Marks for one exam subject. Teachers get only the rows they are assigned
 * to; admins get all; students get their own (once published).
 */
export async function listMarksForExamSubject(
  db: DbClient,
  examSubjectId: string,
): Promise<Mark[]> {
  return unwrap(
    await db.from("marks").select("*").eq("exam_subject_id", examSubjectId),
  );
}

/** A student's marks, optionally limited to one exam. */
export async function listMarksForStudent(
  db: DbClient,
  studentId: string,
  options: { examId?: string } = {},
): Promise<(Mark & { exam_subjects: ExamSubjectInfo | null })[]> {
  let query = db
    .from("marks")
    .select(
      "*, exam_subjects!inner(id, exam_id, total_marks, passing_marks, subjects(id, code, name))",
    )
    .eq("student_id", studentId);

  if (options.examId) query = query.eq("exam_subjects.exam_id", options.examId);

  return unwrap(await query) as (Mark & { exam_subjects: ExamSubjectInfo | null })[];
}

type ExamSubjectInfo = Pick<
  Tables<"exam_subjects">,
  "id" | "exam_id" | "total_marks" | "passing_marks"
> & { subjects: Pick<Tables<"subjects">, "id" | "code" | "name"> | null };

/**
 * Create or update marks for one exam subject in a single request.
 *
 * Allowed for admins, and for teachers only when they are assigned that
 * subject for the student's class/section and the exam is not locked. If any
 * row is not allowed, the database rejects the whole request and nothing is
 * saved. The database also rejects marks above the exam's total marks.
 */
export async function saveMarks(
  db: DbClient,
  examSubjectId: string,
  entries: MarkInput[],
): Promise<Mark[]> {
  if (entries.length === 0) return [];

  const rows = entries.map((entry) => ({
    exam_subject_id: examSubjectId,
    student_id: entry.studentId,
    marks_obtained: entry.isAbsent ? null : entry.marksObtained,
    is_absent: entry.isAbsent ?? false,
    remarks: entry.remarks ?? null,
  }));

  return unwrap(
    await db
      .from("marks")
      .upsert(rows, { onConflict: "exam_subject_id,student_id" })
      .select(),
  );
}
