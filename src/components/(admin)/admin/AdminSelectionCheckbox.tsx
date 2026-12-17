"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/utils/className";

type AdminSelectionCheckboxProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "checked" | "onChange" | "type"
> & {
  checked: boolean;
  indeterminate?: boolean;
  label: string;
  showLabel?: boolean;
  onCheckedChange: (checked: boolean) => void;
  containerClassName?: string;
};

export function AdminSelectionCheckbox({
  checked,
  indeterminate = false,
  label,
  showLabel = false,
  onCheckedChange,
  containerClassName,
  className,
  disabled,
  ...props
}: AdminSelectionCheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      className={cn(
        "inline-flex min-h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center rounded-md pointer-coarse:min-h-11 max-lg:pointer-coarse:min-w-11",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus-ring)",
        showLabel && "min-h-11 justify-start gap-2 px-2 text-sm font-medium text-(--text-secondary) hover:bg-(--interactive-surface-hover) has-[:checked]:text-(--interactive-primary)",
        disabled && "cursor-not-allowed opacity-60",
        containerClassName,
      )}
    >
      <input
        {...props}
        ref={inputRef}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className={cn(
          "size-4 rounded border-(--border-default) accent-(--interactive-primary) outline-none focus-visible:outline-none",
          className,
        )}
      />
      {showLabel ? <span aria-hidden="true">選取</span> : null}
    </label>
  );
}
