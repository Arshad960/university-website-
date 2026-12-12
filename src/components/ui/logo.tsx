import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants/app";

interface LogoProps {
  /** Light text for dark backgrounds. */
  inverted?: boolean;
  className?: string;
}

export function Logo({ inverted = false, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-900/30">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      <span className="leading-tight">
        <span
          className={cn(
            "block font-display text-lg font-extrabold tracking-tight",
            inverted ? "text-white" : "text-ink",
          )}
        >
          {APP_NAME}
        </span>
        <span
          className={cn(
            "block text-[11px] font-medium",
            inverted ? "text-slate-400" : "text-ink-muted",
          )}
        >
          Result Management
        </span>
      </span>
    </span>
  );
}
