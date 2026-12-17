import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { QueryValue } from "@/utils/url";
import { buildPageQuery, getPaginationPages } from "@/utils/pagination";
import { cn } from "@/utils/className";

type PaginationNavLinksProps = React.HTMLAttributes<HTMLDivElement> & {
  page: number;
  pageSize: number;
  totalPages: number;
  basePath: string;
  query: Record<string, QueryValue>;
  pageKey?: string;
};

export function PaginationNavLinks({
  page,
  pageSize,
  totalPages,
  basePath,
  query,
  pageKey = "page",
  className,
  ...rest
}: PaginationNavLinksProps) {
  const hrefForPage = (targetPage: number) =>
    `${basePath}?${buildPageQuery(query, pageKey, targetPage, pageSize)}`;

  return (
    <div className={cn("grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-0.5", className)} {...rest}>
      <NavLink href={hrefForPage(page - 1)} label="上一頁" disabled={page <= 1} rel="prev">
        <ChevronLeft className="size-4" aria-hidden="true" />
      </NavLink>
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-0.5 @min-[34rem]/pager:gap-1">
        {getPaginationPages(page, totalPages).map(item => {
          if (typeof item !== "number") {
            return <span key={item} aria-hidden="true" className="px-1 text-(--text-muted)">…</span>;
          }
          if (item === page) {
            return <span key={item} aria-current="page" className={cn(control, "bg-(--interactive-muted) font-semibold text-(--interactive-primary)")}><span className="sr-only">第 </span>{item}<span className="sr-only"> 頁</span></span>;
          }
          return <NavLink key={item} href={hrefForPage(item)} label={`第 ${item} 頁`}>{item}</NavLink>;
        })}
      </div>
      <NavLink href={hrefForPage(page + 1)} label="下一頁" disabled={page >= totalPages} rel="next">
        <ChevronRight className="size-4" aria-hidden="true" />
      </NavLink>
    </div>
  );
}

const control = "inline-flex min-h-11 min-w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-2 text-sm tabular-nums @min-[34rem]/pager:min-w-10";

type NavLinkProps = {
  href: string;
  label: string;
  disabled?: boolean;
  rel?: "prev" | "next";
  children: React.ReactNode;
};

function NavLink({ href, label, disabled, rel, children }: NavLinkProps) {
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        aria-hidden="true"
        className={cn(control, rel && "min-w-11", "text-(--text-muted) opacity-50")}
      >
        {children}
      </span>
    );
  }

  return (
    <Link
      href={href}
      prefetch={false}
      rel={rel}
      aria-label={label}
      className={cn(control, rel && "min-w-11", "btn ghost")}
    >
      {children}
    </Link>
  );
}
