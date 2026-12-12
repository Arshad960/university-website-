import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AvatarProps {
  /** Shown when no icon is given; first letters of the name. */
  name?: string;
  icon?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizes = {
  sm: "size-9 text-sm",
  md: "size-11 text-base",
  lg: "size-20 text-2xl",
};

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Avatar({ name, icon, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-semibold text-white",
        sizes[size],
        className,
      )}
    >
      {icon ?? (name ? initials(name) : null)}
    </span>
  );
}
