import { cn } from "@/utils/className";

export const adminSearchRowClassName = "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2";

export function AdminToolbar({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("min-w-0 max-lg:[--control-min-height:2.75rem]", className)} {...props} />;
}
