import type { ReactNode } from "react";
import { cn } from "@/utils/className";

export const adminPageGutter = "px-4 sm:px-6 lg:px-8";

type HeadingSectionProps = React.HTMLAttributes<HTMLElement> & {
  title: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
  collection?: boolean;
};

export const HeadingSection = ({
  title,
  description,
  leading,
  breadcrumb,
  actions,
  collection = false,
  className,
  ...rest
}: HeadingSectionProps) => {
  return (
    <section
      {...rest}
      className={cn(
        "flex flex-col gap-2 pt-3 pb-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:pt-5 sm:pb-3",
        adminPageGutter,
        collection && actions && "gap-0 py-2",
        className,
      )}
    >
      <div className="min-w-0 wrap-anywhere">
        {breadcrumb ? <div className="mb-2">{breadcrumb}</div> : null}
        <div className={leading ? "flex min-w-0 items-center gap-3" : undefined}>
          {leading ? <div className="shrink-0">{leading}</div> : null}
          <div className="min-w-0">
            <h1 className={cn("text-lg font-semibold leading-tight text-(--text-primary) sm:text-2xl", collection && "sr-only")}>
              {title}
            </h1>
            {description && (
              <p className={cn("mt-1 text-xs text-(--text-muted) sm:text-sm", collection && "sr-only")}>
                {description}
              </p>
            )}
          </div>
        </div>
      </div>

      {actions && (
        <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:gap-2 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
          {actions}
        </div>
      )}
    </section>
  );
};
