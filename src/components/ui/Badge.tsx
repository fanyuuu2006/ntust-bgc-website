import { cn } from "@/utils/className";

export type BadgeTone = "neutral" | "success" | "info" | "warning" | "danger";

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
};

const toneTokens: Record<BadgeTone, string> = {
  neutral: "var(--status-neutral)",
  success: "var(--status-success)",
  info: "var(--status-info)",
  warning: "var(--status-warning)",
  danger: "var(--status-danger)",
} as const;

export function Badge({ tone = "neutral", className, style, ...props }: BadgeProps) {
  const token = toneTokens[tone];
  const isNeutral = tone === "neutral";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 whitespace-nowrap items-center rounded-full border px-2.5 py-1 text-xs font-medium",
        className,
      )}
      style={{
        backgroundColor: `color-mix(in oklab, ${token} ${isNeutral ? 18 : 23}%, var(--surface-default))`,
        borderColor: `color-mix(in oklab, ${token} ${isNeutral ? 44 : 56}%, var(--border-default))`,
        color: isNeutral
          ? "var(--text-primary)"
          : `color-mix(in oklab, ${token} 38%, var(--text-primary))`,
        ...style,
      }}
      {...props}
    />
  );
}
