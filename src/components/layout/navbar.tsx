import Link from "next/link";
import { LogOut, Menu, Shield, GraduationCap, BookOpen } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABEL } from "@/lib/constants/app";
import type { UserRole } from "@/types";

const ROLE_ICON = {
  admin: Shield,
  teacher: BookOpen,
  student: GraduationCap,
} satisfies Record<UserRole, typeof Shield>;

interface NavbarProps {
  role: UserRole;
  onMenuClick: () => void;
}

export function Navbar({ role, onMenuClick }: NavbarProps) {
  const RoleIcon = ROLE_ICON[role];

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation"
        className="flex size-10 items-center justify-center rounded-xl text-ink-muted hover:bg-slate-100 hover:text-ink lg:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>

      <p className="text-sm font-semibold text-ink">{ROLE_LABEL[role]} portal</p>

      <div className="ml-auto flex items-center gap-3">
        <Badge variant="warning" className="hidden sm:inline-flex">
          Preview · not signed in
        </Badge>
        <Link
          href="/login"
          className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink-muted hover:bg-slate-100 hover:text-ink"
        >
          <LogOut className="size-4" aria-hidden />
          <span className="hidden sm:inline">Sign-in page</span>
          <span className="sr-only sm:hidden">Sign-in page</span>
        </Link>
        <Avatar
          size="sm"
          icon={<RoleIcon className="size-4" aria-hidden />}
          className="shrink-0"
        />
      </div>
    </header>
  );
}
