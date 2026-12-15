import {
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  PenLine,
  UserCircle,
  Users,
} from "lucide-react";
import type { NavSection, UserRole } from "@/types";

/**
 * Sidebar navigation per role.
 * Items marked `soon` are planned modules; they render disabled
 * until their pages exist, so no link ever leads to a 404.
 */
export const NAVIGATION: Record<UserRole, NavSection[]> = {
  admin: [
    {
      title: "Overview",
      items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
    },
    {
      title: "Management",
      items: [
        { label: "Students", href: "/admin/students", icon: GraduationCap, soon: true },
        { label: "Teachers", href: "/admin/teachers", icon: Users, soon: true },
        { label: "Courses", href: "/admin/courses", icon: BookOpen, soon: true },
        { label: "Departments", href: "/admin/departments", icon: Building2, soon: true },
        { label: "Results", href: "/admin/results", icon: FileText, soon: true },
        { label: "Notices", href: "/admin/notices", icon: Megaphone, soon: true },
      ],
    },
    {
      title: "Account",
      items: [{ label: "Profile", href: "/admin/profile", icon: UserCircle }],
    },
  ],
  teacher: [
    {
      title: "Overview",
      items: [{ label: "Dashboard", href: "/teacher", icon: LayoutDashboard }],
    },
    {
      title: "Teaching",
      items: [
        { label: "My Courses", href: "/teacher/courses", icon: BookOpen, soon: true },
        { label: "Marks Entry", href: "/teacher/marks", icon: PenLine, soon: true },
        { label: "Attendance", href: "/teacher/attendance", icon: CalendarCheck, soon: true },
        { label: "Assignments", href: "/teacher/assignments", icon: ClipboardList, soon: true },
      ],
    },
    {
      title: "Account",
      items: [{ label: "Profile", href: "/teacher/profile", icon: UserCircle }],
    },
  ],
  student: [
    {
      title: "Overview",
      items: [{ label: "Dashboard", href: "/student", icon: LayoutDashboard }],
    },
    {
      title: "Academics",
      items: [
        { label: "My Courses", href: "/student/courses", icon: BookOpen },
        { label: "My Results", href: "/student/results", icon: FileText },
        { label: "Attendance", href: "/student/attendance", icon: CalendarCheck },
        { label: "Assignments", href: "/student/assignments", icon: ClipboardList, soon: true },
        { label: "Notices", href: "/student/notices", icon: Megaphone, soon: true },
      ],
    },
    {
      title: "Account",
      items: [{ label: "Profile", href: "/student/profile", icon: UserCircle }],
    },
  ],
};
