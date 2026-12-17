import { PaginationPageSizeSelect } from "@/components/Pagination/PaginationPageSizeSelect";
import { PaginationPageSelect } from "@/components/Pagination/PaginationPageSelect";
import { PaginationNavLinks } from "@/components/Pagination/PaginationNavLinks";
import { DEFAULT_PAGE_SIZE_OPTIONS } from "@/utils/pagination";
import type { QueryValue } from "@/utils/url";
import { cn } from "@/utils/className";

export type PaginationProps = React.HTMLAttributes<HTMLElement> & {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  basePath: string;
  query: Record<string, QueryValue>;
  pageSizeOptions?: readonly number[];
  showPageSize?: boolean;
  pageKey?: string;
};

export function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  basePath,
  query,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  showPageSize = true,
  pageKey = "page",
  className,
  ...rest
}: PaginationProps) {
  const canChangePageSize = showPageSize && pageSizeOptions.some(size => size !== pageSize && (size < total || total > pageSize));
  if (total === 0 || (!canChangePageSize && totalPages <= 1)) return null;
  const canJump = totalPages > 5;
  const useFullRow = canChangePageSize || canJump;

  return (
    <nav
      aria-label="分頁"
      className={cn("@container/pager min-w-0", className)}
      {...rest}
    >
      <div className="grid min-w-0 items-start gap-y-2 @min-[34rem]/pager:flex @min-[34rem]/pager:justify-between @min-[34rem]/pager:gap-x-4">
        {useFullRow ? (
          <div className={cn("flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1 @min-[34rem]/pager:justify-start", canChangePageSize ? "justify-between" : "justify-center")}>
            {canChangePageSize ? <PaginationPageSizeSelect
              pageSize={pageSize}
              pageKey={pageKey}
              options={pageSizeOptions}
              basePath={basePath}
              query={query}
            /> : null}
            {canJump ? <PaginationPageSelect
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              basePath={basePath}
              query={query}
              pageKey={pageKey}
            /> : null}
          </div>
        ) : null}
        {totalPages > 1 && (
          <PaginationNavLinks
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            basePath={basePath}
            query={query}
            pageKey={pageKey}
            className={useFullRow ? "w-full @min-[34rem]/pager:ms-auto @min-[34rem]/pager:w-auto" : "justify-self-center"}
          />
        )}
      </div>
    </nav>
  );
}
