import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "./card";
import { cn } from "@/lib/utils";

type StatTone = "brand" | "sky" | "emerald" | "amber";

const tones: Record<StatTone, string> = {
  brand: "bg-brand-50 text-brand-600",
  sky: "bg-sky-50 text-sky-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
};

interface StatCardProps {
  label: string;
  /** Pass null while no real data is available; renders an em dash. */
  value: string | number | null;
  icon: LucideIcon;
  hint?: string;
  tone?: StatTone;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = "brand",
}: StatCardProps) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-muted">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
            {value ?? (
              <>
                <span aria-hidden>—</span>
                <span className="sr-only">No data yet</span>
              </>
            )}
          </p>
          {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
        </div>
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            tones[tone],
          )}
        >
          <Icon className="size-5" aria-hidden />
        </div>
      </div>
    </Card>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
  );
}
