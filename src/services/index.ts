/**
 * Data-access layer. Import from here:
 *
 *   import { listStudents, ServiceError } from "@/services";
 *
 * Every function takes a Supabase client as its first argument and throws a
 * ServiceError on failure. Row Level Security in the database decides what
 * each signed-in user may read or change.
 */
export * from "./base";
export * from "./academic-years";
export * from "./classes";
export * from "./subjects";
export * from "./students";
export * from "./teachers";
export * from "./exams";
export * from "./marks";
export * from "./results";
export { checkDatabaseConnection } from "./health";

export * from "./student-portal";
