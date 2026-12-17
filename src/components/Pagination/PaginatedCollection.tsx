import { redirect } from "next/navigation";
import { Pagination, type PaginationProps } from "@/components/Pagination/Pagination";
import { PaginationSummary } from "@/components/Pagination/PaginationSummary";
import { cn } from "@/utils/className";
import { buildPageQuery } from "@/utils/pagination";

type PaginatedCollectionProps = Omit<PaginationProps, "className"> & {
  children: React.ReactNode;
  summary?: React.ReactNode;
  itemLabel?: string;
  className?: string;
  summaryClassName?: string;
  paginationClassName?: string;
};

export function PaginatedCollection({
  children,
  summary,
  itemLabel = "筆",
  className,
  summaryClassName,
  paginationClassName,
  ...pagination
}: PaginatedCollectionProps) {
  const lastPage = Math.max(1, pagination.totalPages);
  if (pagination.page > lastPage) {
    const query = buildPageQuery(pagination.query, pagination.pageKey ?? "page", lastPage, pagination.pageSize);
    redirect(`${pagination.basePath}?${query}`);
  }

  return (
    <div className={cn("min-w-0 space-y-3", className)}>
      {summary === undefined ? (
        <PaginationSummary
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          totalPages={pagination.totalPages}
          unit={itemLabel}
          className={summaryClassName}
        />
      ) : summary}
      {children}
      <Pagination {...pagination} className={paginationClassName} />
    </div>
  );
}
