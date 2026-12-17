import { cn } from "@/utils/className";

export const formControlClassName =
  "min-h-(--control-min-height) min-w-0 w-full max-w-full rounded-lg border border-(--border-default) bg-(--surface-default) px-3 py-2 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) transition-[border-color] duration-150 hover:border-(--border-strong) focus-visible:border-(--interactive-primary) aria-invalid:border-(--status-danger) aria-invalid:focus-visible:border-(--status-danger) disabled:cursor-not-allowed disabled:bg-(--surface-subtle) disabled:text-(--text-muted) disabled:opacity-80";

type InputProps = React.ComponentProps<"input"> & {
  invalid?: boolean;
};

export function Input({
  className,
  invalid,
  "aria-invalid": ariaInvalid,
  ...props
}: InputProps) {
  return (
    <input
      className={cn(formControlClassName, className)}
      aria-invalid={invalid ?? ariaInvalid}
      {...props}
    />
  );
}
