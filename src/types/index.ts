import type { LucideIcon } from "lucide-react";

export type UserRole = "admin" | "teacher" | "student";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Page is planned but not built yet; rendered as disabled. */
  soon?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface ChartSeries {
  key: string;
  label: string;
  color?: string;
}

export type ChartDatum = Record<string, string | number>;
