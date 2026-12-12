import type { UserRole } from "@/types";

export const APP_NAME = "SRMS";
export const APP_FULL_NAME = "Student Result Management System";

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
};

/** Landing route for each role's dashboard. */
export const ROLE_HOME: Record<UserRole, string> = {
  admin: "/admin",
  teacher: "/teacher",
  student: "/student",
};

export const CHART_COLORS = {
  brand: "#4f46e5",
  sky: "#0ea5e9",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
} as const;
