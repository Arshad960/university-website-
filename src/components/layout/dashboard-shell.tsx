"use client";

import type { ReactNode } from "react";
import { MobileSidebar, SidebarContent } from "./sidebar";
import { Navbar, type NavbarUser } from "./navbar";
import { useDisclosure } from "@/hooks/use-disclosure";
import type { UserRole } from "@/types";

interface DashboardShellProps {
  role: UserRole;
  user: NavbarUser;
  children: ReactNode;
}

/** Sidebar + navbar frame shared by every role's pages. */
export function DashboardShell({ role, user, children }: DashboardShellProps) {
  const nav = useDisclosure();

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-pop"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent role={role} />
      </aside>

      <MobileSidebar role={role} open={nav.open} onClose={nav.onClose} />

      <div className="lg:pl-64">
        <Navbar role={role} user={user} onMenuClick={nav.onOpen} />
        <main
          id="main"
          className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
