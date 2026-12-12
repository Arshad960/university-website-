"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { NAVIGATION } from "@/lib/constants/navigation";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/constants/app";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

interface SidebarContentProps {
  role: UserRole;
  onNavigate?: () => void;
}

function isActive(pathname: string, href: string, role: UserRole) {
  if (href === ROLE_HOME[role]) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarContent({ role, onNavigate }: SidebarContentProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-sidebar text-slate-300">
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <Link
          href={ROLE_HOME[role]}
          onClick={onNavigate}
          aria-label="SRMS home"
          className="rounded-lg"
        >
          <Logo inverted />
        </Link>
      </div>

      <nav
        aria-label={`${ROLE_LABEL[role]} navigation`}
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {NAVIGATION[role].map((section) => (
          <div key={section.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {section.title}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;

                if (item.soon) {
                  return (
                    <li key={item.href}>
                      <span
                        aria-disabled="true"
                        className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500"
                      >
                        <Icon className="size-[18px] shrink-0" aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Soon
                        </span>
                      </span>
                    </li>
                  );
                }

                const active = isActive(pathname, item.href, role);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-brand-600 text-white shadow-lg shadow-brand-900/30"
                          : "text-slate-300 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      <Icon className="size-[18px] shrink-0" aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 px-5 py-4">
        <p className="text-xs font-medium text-slate-400">
          {ROLE_LABEL[role]} portal
        </p>
        <p className="mt-0.5 text-[11px] text-slate-600">
          Student Result Management System
        </p>
      </div>
    </div>
  );
}

interface MobileSidebarProps extends SidebarContentProps {
  open: boolean;
  onClose: () => void;
}

/** Slide-over navigation for screens below the lg breakpoint. */
export function MobileSidebar({ role, open, onClose }: MobileSidebarProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        aria-label="Close navigation"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="relative h-full w-72 max-w-[85vw] shadow-pop"
      >
        <SidebarContent role={role} onNavigate={onClose} />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="absolute right-3 top-3.5 flex size-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
