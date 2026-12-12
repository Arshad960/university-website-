/**
 * Database types for the SRMS Supabase schema.
 *
 * Hand-written to match supabase/migrations/*.sql exactly. Once you have the
 * Supabase CLI linked to your project you can regenerate the equivalent with:
 *   npx supabase gen types typescript --project-id <ref> > src/types/database.generated.ts
 * See PHASE-2-SETUP.md. When you change a migration, update this file too.
 */

// ---- Enums and string unions (mirror the SQL CHECK constraints) --------

export type UserRole = "admin" | "teacher" | "student";
export type Gender = "male" | "female" | "other";
export type EnrollmentStatus = "active" | "promoted" | "withdrawn" | "graduated";
export type ExamType =
  | "midterm"
  | "final"
  | "quiz"
  | "assignment"
  | "practical"
  | "other";
export type ResultStatus = "pass" | "fail" | "withheld" | "incomplete";

// ---- Row types (what a SELECT returns) ---------------------------------

export type ProfileRow = {
  id: string;
  role: UserRole;
  full_name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  gender: Gender | null;
  registration_no: string | null;
  employee_no: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AcademicYearRow = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
};

export type ClassRow = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type SectionRow = {
  id: string;
  class_id: string;
  name: string;
  capacity: number | null;
  created_at: string;
  updated_at: string;
};

export type SubjectRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  credit_hours: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type TeacherAssignmentRow = {
  id: string;
  teacher_id: string;
  academic_year_id: string;
  class_id: string;
  section_id: string | null;
  subject_id: string;
  created_at: string;
  updated_at: string;
};

export type StudentEnrollmentRow = {
  id: string;
  student_id: string;
  academic_year_id: string;
  class_id: string;
  section_id: string | null;
  roll_no: string | null;
  status: EnrollmentStatus;
  created_at: string;
  updated_at: string;
};

export type ExamRow = {
  id: string;
  name: string;
  exam_type: ExamType;
  academic_year_id: string;
  class_id: string;
  start_date: string | null;
  end_date: string | null;
  marks_locked: boolean;
  results_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ExamSubjectRow = {
  id: string;
  exam_id: string;
  subject_id: string;
  total_marks: number;
  passing_marks: number;
  exam_date: string | null;
  created_at: string;
  updated_at: string;
};

export type MarkRow = {
  id: string;
  exam_subject_id: string;
  student_id: string;
  marks_obtained: number | null;
  is_absent: boolean;
  remarks: string | null;
  entered_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ResultRow = {
  id: string;
  exam_id: string;
  student_id: string;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  grade: string | null;
  gpa: number | null;
  result_status: ResultStatus;
  remarks: string | null;
  generated_at: string;
  created_at: string;
  updated_at: string;
};

// ---- Insert / Update helpers ------------------------------------------

/** Insert shape: `Required` keys must be given, everything else is optional. */
type InsertOf<Row, Required extends keyof Row> = Pick<Row, Required> &
  Partial<Omit<Row, Required>>;

type UpdateOf<Row> = Partial<Row>;

// Columns that only the database may set; the services never send them.
type MarkServerColumns = "entered_by" | "updated_by";
type ExamServerColumns = "published_at";

/** One foreign key, in the shape supabase-js needs for typed embedded selects. */
type Fk<
  Name extends string,
  Cols extends string[],
  Ref extends string,
  RefCols extends string[],
> = {
  foreignKeyName: Name;
  columns: Cols;
  isOneToOne: false;
  referencedRelation: Ref;
  referencedColumns: RefCols;
};

type Table<Row, Insert, Update = UpdateOf<Row>, Relationships extends unknown[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        // profiles are created by the auth trigger; inserting is admin-only.
        InsertOf<ProfileRow, "id" | "full_name">
      >;
      academic_years: Table<
        AcademicYearRow,
        InsertOf<AcademicYearRow, "name" | "start_date" | "end_date">
      >;
      classes: Table<ClassRow, InsertOf<ClassRow, "name">>;
      sections: Table<
        SectionRow,
        InsertOf<SectionRow, "class_id" | "name">,
        UpdateOf<SectionRow>,
        [Fk<"sections_class_id_fkey", ["class_id"], "classes", ["id"]>]
      >;
      subjects: Table<SubjectRow, InsertOf<SubjectRow, "code" | "name">>;
      teacher_assignments: Table<
        TeacherAssignmentRow,
        InsertOf<
          TeacherAssignmentRow,
          "teacher_id" | "academic_year_id" | "class_id" | "subject_id"
        >,
        UpdateOf<TeacherAssignmentRow>,
        [
          Fk<"teacher_assignments_teacher_id_fkey", ["teacher_id"], "profiles", ["id"]>,
          Fk<
            "teacher_assignments_academic_year_id_fkey",
            ["academic_year_id"],
            "academic_years",
            ["id"]
          >,
          Fk<"teacher_assignments_class_id_fkey", ["class_id"], "classes", ["id"]>,
          Fk<"teacher_assignments_subject_id_fkey", ["subject_id"], "subjects", ["id"]>,
          Fk<
            "teacher_assignments_section_fk",
            ["section_id", "class_id"],
            "sections",
            ["id", "class_id"]
          >,
        ]
      >;
      student_enrollments: Table<
        StudentEnrollmentRow,
        InsertOf<
          StudentEnrollmentRow,
          "student_id" | "academic_year_id" | "class_id"
        >,
        UpdateOf<StudentEnrollmentRow>,
        [
          Fk<"student_enrollments_student_id_fkey", ["student_id"], "profiles", ["id"]>,
          Fk<
            "student_enrollments_academic_year_id_fkey",
            ["academic_year_id"],
            "academic_years",
            ["id"]
          >,
          Fk<"student_enrollments_class_id_fkey", ["class_id"], "classes", ["id"]>,
          Fk<
            "student_enrollments_section_fk",
            ["section_id", "class_id"],
            "sections",
            ["id", "class_id"]
          >,
        ]
      >;
      exams: Table<
        ExamRow,
        Omit<
          InsertOf<ExamRow, "name" | "academic_year_id" | "class_id">,
          ExamServerColumns
        >,
        Omit<UpdateOf<ExamRow>, ExamServerColumns>,
        [
          Fk<
            "exams_academic_year_id_fkey",
            ["academic_year_id"],
            "academic_years",
            ["id"]
          >,
          Fk<"exams_class_id_fkey", ["class_id"], "classes", ["id"]>,
        ]
      >;
      exam_subjects: Table<
        ExamSubjectRow,
        InsertOf<
          ExamSubjectRow,
          "exam_id" | "subject_id" | "total_marks" | "passing_marks"
        >,
        UpdateOf<ExamSubjectRow>,
        [
          Fk<"exam_subjects_exam_id_fkey", ["exam_id"], "exams", ["id"]>,
          Fk<"exam_subjects_subject_id_fkey", ["subject_id"], "subjects", ["id"]>,
        ]
      >;
      marks: Table<
        MarkRow,
        Omit<
          InsertOf<MarkRow, "exam_subject_id" | "student_id">,
          MarkServerColumns
        >,
        Omit<UpdateOf<MarkRow>, MarkServerColumns>,
        [
          Fk<"marks_exam_subject_id_fkey", ["exam_subject_id"], "exam_subjects", ["id"]>,
          Fk<"marks_student_id_fkey", ["student_id"], "profiles", ["id"]>,
          Fk<"marks_entered_by_fkey", ["entered_by"], "profiles", ["id"]>,
          Fk<"marks_updated_by_fkey", ["updated_by"], "profiles", ["id"]>,
        ]
      >;
      results: Table<
        ResultRow,
        InsertOf<
          ResultRow,
          "exam_id" | "student_id" | "total_marks" | "obtained_marks" | "percentage"
        >,
        UpdateOf<ResultRow>,
        [
          Fk<"results_exam_id_fkey", ["exam_id"], "exams", ["id"]>,
          Fk<"results_student_id_fkey", ["student_id"], "profiles", ["id"]>,
        ]
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      srms_health: {
        Args: Record<PropertyKey, never>;
        Returns: { status: string; checked_at: string };
      };
    };
    Enums: {
      user_role: UserRole;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

// ---- Convenience aliases ----------------------------------------------

type PublicSchema = Database["public"];
export type TableName = keyof PublicSchema["Tables"];
export type Tables<T extends TableName> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends TableName> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends TableName> = PublicSchema["Tables"][T]["Update"];
