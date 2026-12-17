import Form from "next/form";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { buildPageQuery } from "@/utils/pagination";
import type { QueryValue } from "@/utils/url";

type PaginationPageSelectProps = {
  page: number;
  pageSize: number;
  totalPages: number;
  basePath: string;
  query: Record<string, QueryValue>;
  pageKey: string;
};

export function PaginationPageSelect({
  page,
  pageSize,
  totalPages,
  basePath,
  query,
  pageKey,
}: PaginationPageSelectProps) {
  const fields = new URLSearchParams(buildPageQuery(query, pageKey, undefined, pageSize));

  return (
    <details className="group min-w-0">
      <summary className="btn ghost flex min-h-11 cursor-pointer list-none items-center justify-center gap-1 rounded-lg px-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) [&::-webkit-details-marker]:hidden">
        跳頁
        <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
      </summary>
      <Form action={basePath} prefetch={false} className="mt-1 flex min-w-0 flex-wrap items-center justify-center gap-2" key={page}>
        {Array.from(fields.entries()).map(([name, value], index) => (
          <input key={`${name}-${index}`} type="hidden" name={name} value={value} />
        ))}
        <label className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-(--text-muted)">
          <span className="sr-only">前往頁碼，最多 {totalPages} 頁</span>
          <Input
            type="number"
            name={pageKey}
            inputMode="numeric"
            min={1}
            max={totalPages}
            step={1}
            defaultValue={page}
            required
            className="min-h-10 w-18 px-2 py-1 text-sm tabular-nums"
          />
          <span aria-hidden="true">/ {totalPages} 頁</span>
        </label>
        <Button type="submit" variant="outline" className="px-2.5">前往</Button>
      </Form>
    </details>
  );
}
