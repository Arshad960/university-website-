import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface InfoItem {
  label: string;
  value: ReactNode;
}

/** Label/value pairs as an accessible description list. */
export function InfoList({
  items,
  className,
}: {
  items: InfoItem[];
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-x-8 gap-y-4 sm:grid-cols-2", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {item.label}
          </dt>
          <dd className="mt-1 break-words text-sm font-medium text-ink">
            {item.value || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
