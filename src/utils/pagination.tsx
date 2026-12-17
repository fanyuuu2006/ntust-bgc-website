import {
  readSingleQueryValue,
  type QueryParamValue,
} from "@/libs/query-params";
import { buildQueryString, type QueryValue } from "@/utils/url";

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export function parsePage(value: QueryParamValue): number {
  const parsed = Number(readSingleQueryValue(value));
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export function buildPageQuery(
  query: Record<string, QueryValue>,
  pageKey: string,
  page: number | undefined,
  pageSize: number,
) {
  return buildQueryString(
    query,
    pageKey === "page" ? { page, pageSize } : { [pageKey]: page },
  );
}

export function parsePageSize(
  value: QueryParamValue,
  defaultPageSize: number,
  maxPageSize = 100,
): number {
  const parsed = Number(readSingleQueryValue(value));
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(maxPageSize, parsed)
    : defaultPageSize;
}

export function getPageRange(page: number, pageSize: number, total: number) {
  const offset = (page - 1) * pageSize;

  if (total === 0 || offset >= total) {
    return { start: 0, end: 0 };
  }

  const start = offset + 1;
  const end = Math.min(page * pageSize, total);
  return { start, end };
}

export function getPaginationPages(page: number, totalPages: number): (number | "start-gap" | "end-gap")[] {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
  if (page <= 3) return [1, 2, 3, "end-gap", totalPages];
  if (page >= totalPages - 2) return [1, "start-gap", totalPages - 2, totalPages - 1, totalPages];
  return [1, "start-gap", page, "end-gap", totalPages];
}

export { DEFAULT_PAGE_SIZE_OPTIONS };
