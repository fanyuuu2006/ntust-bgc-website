import type { ReactNode } from "react";
import { cn } from "@/utils/className";

export function AdminCardSelectionActions({ active, checkbox, children, className }: {
  active: boolean;
  checkbox: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-t border-(--border-muted) pt-3", className)}>
      <div className="relative min-h-8">
        <div inert={active} className={active ? "invisible" : undefined}>{children}</div>
        {active ? <div className="pointer-events-none absolute inset-0 flex items-center">
          <div className="pointer-events-auto">{checkbox}</div>
        </div> : null}
      </div>
    </div>
  );
}
