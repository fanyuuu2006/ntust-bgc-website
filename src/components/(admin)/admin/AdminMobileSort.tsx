import { ArrowUpDown } from "lucide-react";
import { PreservedQueryFields } from "@/components/query/PreservedQueryFields";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { AnchoredPopover } from "@/components/ui/AnchoredPopover";
import { cn } from "@/utils/className";
import type { QueryValue } from "@/utils/url";

export function AdminMobileSort({ action, query, fields, className }: {
  action: string;
  query: Record<string, QueryValue>;
  fields: Readonly<Record<string, string>>;
  className?: string;
}) {
  const orderBy = String(query.orderBy ?? "");
  const ascending = query.orderDirection === "asc";

  return (
    <div className={cn("min-w-0 lg:hidden", className)}>
      <AnchoredPopover
        trigger={<><ArrowUpDown className="size-4 shrink-0" aria-hidden="true" />排序</>}
        triggerProps={{
          className: "w-full justify-start px-2.5",
          "aria-label": `排序，目前為${fields[orderBy] ?? "預設欄位"}${ascending ? "升冪" : "降冪"}`,
        }}
        resetFormOnOpen
      >
      <form key={`${orderBy}:${ascending}`} method="GET" action={action} className="grid min-w-0 grid-cols-2 gap-2">
        <PreservedQueryFields query={query} ownedKeys={["orderBy", "orderDirection"]} />
        <label className="grid min-w-0 gap-1 text-sm">
          排序欄位
          <Select name="orderBy" aria-label="排序欄位" defaultValue={orderBy} className="w-full min-w-0">
            {Object.entries(fields).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          排序方向
          <Select name="orderDirection" aria-label="排序方向" defaultValue={ascending ? "asc" : "desc"} className="w-full min-w-0">
            <option value="asc">升冪</option>
            <option value="desc">降冪</option>
          </Select>
        </label>
        <Button type="submit" size="sm" className="col-span-2 min-h-11 justify-self-end">套用排序</Button>
      </form>
      </AnchoredPopover>
    </div>
  );
}
