import type { ReactNode } from "react";
import { cn } from "@/utils/className";

export function DetailField({ label, children, className }: {
  label: string;
  children?: ReactNode;
  className?: string;
}) {
  const value = typeof children === "string" ? children.trim() : children;

  return (
    <div className={cn("min-w-0", className)}>
      <dt className="wrap-anywhere text-xs font-medium text-(--text-muted)">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm font-medium text-(--text-primary)">
        {value === "" || value == null ? <span className="font-normal text-(--text-muted)">尚未填寫</span> : value}
      </dd>
    </div>
  );
}
