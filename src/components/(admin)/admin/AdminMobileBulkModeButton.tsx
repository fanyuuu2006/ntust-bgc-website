"use client";

import { Button } from "@/components/ui/Button";
import type { ReactNode } from "react";
import { cn } from "@/utils/className";

export function AdminMobileBulkModeButton({
  active,
  disabled = false,
  selectedCount = 0,
  summary,
  selectionControl,
  actions,
  onChange,
  className = "lg:hidden",
}: {
  active: boolean;
  disabled?: boolean;
  selectedCount?: number;
  summary?: ReactNode;
  selectionControl?: ReactNode;
  actions?: ReactNode;
  onChange: (active: boolean) => void;
  className?: string;
}) {
  return (
    <div data-selection-toolbar className={cn("flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1", className)}>
      {active ? <>
        {selectionControl}
        <span className="text-xs whitespace-nowrap text-(--text-secondary)" aria-live="polite">已選 {selectedCount} 筆</span>
      </> : summary}
      <div className="ms-auto flex items-center gap-1">
        {active ? actions : null}
        <Button type="button" size="sm" variant={active ? "text" : "outline"} disabled={disabled}
          aria-pressed={active} className="min-h-11 min-w-11 px-2" onClick={() => onChange(!active)}>
          {active ? "完成" : "選取"}
        </Button>
      </div>
    </div>
  );
}
