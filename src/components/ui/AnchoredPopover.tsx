"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/className";
import styles from "./AnchoredPopover.module.css";

type Props = {
  trigger: ReactNode;
  triggerProps?: ComponentProps<typeof Button>;
  panelClassName?: string;
  resetFormOnOpen?: boolean;
  children: ReactNode;
};

export function AnchoredPopover({ trigger, triggerProps, panelClassName, resetFormOnOpen, children }: Props) {
  const id = useId();

  return (
    <>
      <Button variant="outline" {...triggerProps} popoverTarget={id} aria-controls={id}>
        {trigger}
      </Button>
      <div
        id={id}
        popover="auto"
        className={cn(styles.panel, "rounded-xl border border-(--border-default) bg-(--surface-default) p-3 text-(--text-primary) shadow-(--shadow-card)", panelClassName)}
        onBeforeToggle={resetFormOnOpen ? (event) => {
          if (event.newState === "open") {
            event.currentTarget.querySelectorAll("form").forEach((form) => form.reset());
          }
        } : undefined}
      >
        {children}
      </div>
    </>
  );
}
