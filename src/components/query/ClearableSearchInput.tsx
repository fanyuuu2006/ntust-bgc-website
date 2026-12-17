"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/utils/className";

type ClearableSearchInputProps = {
  initialValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  onClear?: () => void;
  clearHref?: string;
  name?: string;
  id?: string;
  placeholder: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  required?: boolean;
  maxLength?: number;
  pattern?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  role?: React.AriaRole;
  "aria-label"?: string;
  "aria-expanded"?: React.AriaAttributes["aria-expanded"];
  "aria-controls"?: string;
  "aria-autocomplete"?: React.AriaAttributes["aria-autocomplete"];
  "aria-activedescendant"?: string;
};

export function ClearableSearchInput({
  initialValue = "",
  ...props
}: ClearableSearchInputProps) {
  return <ClearableSearchInputControl key={initialValue} initialValue={initialValue} {...props} />;
}

function ClearableSearchInputControl({
  initialValue = "",
  value: controlledValue,
  onValueChange,
  onClear,
  clearHref,
  name,
  id,
  placeholder,
  className,
  inputClassName,
  disabled,
  required,
  maxLength,
  pattern,
  inputMode,
  onKeyDown,
  role,
  "aria-label": ariaLabel,
  "aria-expanded": ariaExpanded,
  "aria-controls": ariaControls,
  "aria-autocomplete": ariaAutocomplete,
  "aria-activedescendant": ariaActiveDescendant,
}: ClearableSearchInputProps) {
  const router = useRouter();
  const [localValue, setLocalValue] = useState(initialValue);
  const value = controlledValue ?? localValue;
  const hasValue = value.trim().length > 0;

  function updateValue(nextValue: string) {
    if (controlledValue === undefined) setLocalValue(nextValue);
    onValueChange?.(nextValue);
  }

  return (
    <div className={cn("relative min-w-0 w-full", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-(--text-muted)"
      />
      <Input
        type="search"
        autoComplete="off"
        name={name}
        id={id}
        value={value}
        onInput={(event) => updateValue(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        required={required}
        maxLength={maxLength}
        pattern={pattern}
        inputMode={inputMode}
        placeholder={placeholder}
        aria-label={ariaLabel}
        role={role}
        aria-expanded={ariaExpanded}
        aria-controls={ariaControls}
        aria-autocomplete={ariaAutocomplete}
        aria-activedescendant={ariaActiveDescendant}
        className={cn("pl-9", hasValue && "pr-11", inputClassName)}
      />
      {hasValue && (
        <button
          type="button"
          aria-label="清除搜尋"
          disabled={disabled}
          onClick={() => {
            updateValue("");
            onClear?.();
            if (!onClear && clearHref) router.replace(clearHref);
          }}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--surface-subtle) hover:text-(--text-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>
  );
}
