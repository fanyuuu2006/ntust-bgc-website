"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/className";

export type ModalSize = "sm" | "md" | "lg";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  size?: ModalSize;
  className?: string;
  contentClassName?: string;
  closeLabel?: string;
  closeDisabled?: boolean;
  headerActions?: React.ReactNode;
};

const sizeClassNames: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-3xl",
};

let bodyScrollLockCount = 0;
let initialBodyOverflow: string | null = null;

function lockBodyScroll() {
  if (bodyScrollLockCount === 0) {
    initialBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }

  bodyScrollLockCount += 1;
}

function unlockBodyScroll() {
  if (bodyScrollLockCount === 0) return;

  bodyScrollLockCount -= 1;

  if (bodyScrollLockCount === 0) {
    document.body.style.overflow = initialBodyOverflow ?? "";
    initialBodyOverflow = null;
  }
}

function synchronizeDialog(dialog: HTMLDialogElement, open: boolean) {
  if (!dialog.isConnected) return;

  try {
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  } catch (error) {
    if (error instanceof DOMException && error.name === "InvalidStateError") return;

    throw error;
  }
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
  className,
  contentClassName,
  closeLabel = "關閉對話框",
  closeDisabled = false,
  headerActions,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const hasBodyScrollLock = useRef(false);
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      const activeElement = document.activeElement;
      previouslyFocusedElement.current =
        activeElement instanceof HTMLElement ? activeElement : null;
      const popover = activeElement?.closest("[popover]");
      if (popover) {
        const opener = Array.from(document.querySelectorAll<HTMLButtonElement>("button[popovertarget]"))
          .find((button) => button.popoverTargetElement === popover);
        if (opener) previouslyFocusedElement.current = opener;
      }
    }

    synchronizeDialog(dialog, open);

    if (!open && previouslyFocusedElement.current?.isConnected) {
      const trigger = previouslyFocusedElement.current;
      requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
      previouslyFocusedElement.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open || hasBodyScrollLock.current) return;

    lockBodyScroll();
    hasBodyScrollLock.current = true;

    return () => {
      if (!hasBodyScrollLock.current) return;

      unlockBodyScroll();
      hasBodyScrollLock.current = false;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={(event) => {
        // React propagates dialog events through nested editor dialogs.
        event.stopPropagation();
        onClose();
      }}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose();
      }}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={cn(
        "m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] flex-col overflow-hidden rounded-2xl border border-(--border-default) bg-(--surface-elevated) p-0 text-(--text-primary) shadow-(--shadow-card) backdrop:bg-(--overlay-backdrop) open:flex sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)]",
        sizeClassNames[size],
        className,
      )}
    >
      <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 border-b border-(--border-default) px-4 py-2.5 sm:px-5">
        <div className="min-w-0">
          <h2 id={titleId} className="wrap-anywhere text-lg font-bold">
            {title}
          </h2>
          {description ? (
            <p id={descriptionId} className="mt-1 break-words text-sm leading-6 text-(--text-muted)">
              {description}
            </p>
          ) : null}
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
          {headerActions}
          <Button variant="ghost" size="sm" iconOnly onClick={onClose} disabled={closeDisabled} aria-label={closeLabel} className="size-11 shrink-0">
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <div className={cn("min-h-0 min-w-0 max-w-full overflow-y-auto overscroll-contain p-4 sm:p-5", contentClassName)}>
        {children}
      </div>
    </dialog>
  );
}
