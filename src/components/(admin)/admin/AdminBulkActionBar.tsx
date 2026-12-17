"use client";

import type { ReactNode } from "react";
import { AnchoredPopover } from "@/components/ui/AnchoredPopover";
import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/className";
import { AdminMobileBulkModeButton } from "./AdminMobileBulkModeButton";

const responsiveClasses = {
  lg: { mobileOnly: "lg:hidden", desktopOnly: "hidden lg:flex" },
  xl: { mobileOnly: "xl:hidden", desktopOnly: "hidden xl:flex" },
};

export function AdminBulkActionBar({
  selectedCount,
  disabled = false,
  onClear,
  summary,
  mobileMode,
  onMobileModeChange,
  selectPage,
  selectionControl,
  children,
  notice,
  desktopBreakpoint = "lg",
  mobileActions,
  mobileNotice,
}: {
  selectedCount: number;
  disabled?: boolean;
  onClear: () => void;
  summary?: ReactNode;
  mobileMode: boolean;
  onMobileModeChange: (active: boolean) => void;
  selectPage: ReactNode;
  selectionControl?: ReactNode;
  children: ReactNode;
  notice?: ReactNode;
  desktopBreakpoint?: keyof typeof responsiveClasses;
  mobileActions?: ReactNode;
  mobileNotice?: ReactNode;
}) {
  const breakpoint = responsiveClasses[desktopBreakpoint];
  const hasSelection = selectedCount > 0;
  const message = mobileNotice ?? notice;

  return (
    <>
      <AdminMobileBulkModeButton
        summary={summary}
        active={mobileMode}
        disabled={disabled}
        selectedCount={selectedCount}
        selectionControl={selectPage}
        className={breakpoint.mobileOnly}
        onChange={onMobileModeChange}
        actions={
          <AnchoredPopover
            trigger="批次操作"
            triggerProps={{
              size: "sm",
              disabled: !hasSelection,
              className: "min-h-11 px-2",
            }}
          >
            <div className="grid min-w-0 gap-3" role="region" aria-label="批次操作">
              {mobileActions ?? children}
              {message ? <div className="wrap-anywhere text-sm text-(--danger)" role="alert">{message}</div> : null}
            </div>
          </AnchoredPopover>
        }
      />
      {hasSelection ? (
        <div
          role="region"
          aria-label="批次操作"
          className={cn(
            "min-w-0 flex-wrap items-center gap-2 border-y border-(--border-default) bg-(--surface-subtle) px-2 py-2",
            breakpoint.desktopOnly,
          )}
        >
          {selectionControl}
          <p className="shrink-0 text-sm font-medium text-(--text-primary)" aria-live="polite">已選取 {selectedCount} 筆</p>
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
            {children}
            <Button type="button" size="sm" variant="text" disabled={disabled} onClick={onClear}>清除選取</Button>
          </div>
          {notice ? <div className="basis-full min-w-0 wrap-anywhere text-sm text-(--danger)" role="alert">{notice}</div> : null}
        </div>
      ) : summary ? <div className={breakpoint.desktopOnly}>{summary}</div> : null}
    </>
  );
}
