"use client";

import Form from "next/form";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { cn } from "@/utils/className";
import { buildQueryString, type QueryValue } from "@/utils/url";
import { useHydrated } from "@/hooks/useHydrated";

type PaginationPageSizeSelectProps = {
  pageSize: number;
  pageKey: string;
  options: readonly number[];
  basePath: string;
  query: Record<string, QueryValue>;
};

export function PaginationPageSizeSelect({
  pageSize,
  pageKey,
  options,
  basePath,
  query,
}: PaginationPageSizeSelectProps) {
  const hydrated = useHydrated();
  const fields = new URLSearchParams(buildQueryString(query, { [pageKey]: 1, pageSize: undefined }));
  const visibleOptions = options.includes(pageSize)
    ? options
    : [...options, pageSize].sort((left, right) => left - right);

  return (
    <Form action={basePath} prefetch={false} className="flex min-w-0 flex-wrap items-center gap-2">
      {Array.from(fields.entries()).map(([name, value], index) => (
        <input key={`${name}-${index}`} type="hidden" name={name} value={value} />
      ))}
      <label className="flex items-center gap-1.5 whitespace-nowrap text-sm text-(--text-muted)">
        每頁
        <Select
          key={pageSize}
          name="pageSize"
          defaultValue={pageSize}
          onChange={event => event.currentTarget.form?.requestSubmit()}
          aria-label="每頁顯示筆數"
          className="min-h-10 w-auto bg-(--surface-subtle) px-2 py-1 text-sm"
        >
          {visibleOptions.map(option => <option key={option} value={option}>{option}</option>)}
        </Select>
        筆
      </label>
      <Button type="submit" variant="outline" className={cn(hydrated && "sr-only focus-visible:not-sr-only")}>套用每頁筆數</Button>
    </Form>
  );
}
