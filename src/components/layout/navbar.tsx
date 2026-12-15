import { LogOut, Menu } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { signOut } from "@/features/auth/actions";
import { ROLE_LABEL } from "@/lib/constants/app";
import type { UserRole } from "@/types";

export interface NavbarUser {
  fullName: string;
  email: string | null;
}

interface NavbarProps {
  role: UserRole;
  user: NavbarUser;
  onMenuClick: () => void;
}

export function Navbar({ role, user, onMenuClick }: NavbarProps) {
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
        <div className="hidden min-w-0 text-right sm:block">
          <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
          <p className="truncate text-xs text-ink-muted">{ROLE_LABEL[role]}</p>
        </div>
        <Avatar size="sm" name={user.fullName} className="shrink-0" />
        <form action={signOut}>
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink-muted hover:bg-slate-100 hover:text-ink"
          >
            <LogOut className="size-4" aria-hidden />
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </button>
        </form>
      </div>
    </header>
  );
}
