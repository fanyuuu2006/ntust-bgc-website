import { AdminToolbar, adminSearchRowClassName } from "@/components/(admin)/admin/AdminToolbar";
import { AdminMobileSort } from "@/components/(admin)/admin/AdminMobileSort";
import { ClearableSearchInput } from "@/components/query/ClearableSearchInput";
import { PreservedQueryFields } from "@/components/query/PreservedQueryFields";
import { QueryFilterDisclosure } from "@/components/query/QueryFilterDisclosure";
import { QueryFilterForm } from "@/components/query/QueryFilterForm";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { buildOwnedQueryHref } from "@/libs/query-navigation";
import type { AcademicYear, MembershipStatus } from "@/types/database";
import { buildQueryString } from "@/utils/url";

const BASE_PATH = "/admin/memberships";
const SORT_LABELS = { joined_at: "加入時間", created_at: "建立時間", status: "狀態" };

type Props = {
  academicYears: AcademicYear[];
  query: {
    search?: string;
    user_id?: string;
    userListReturnTo?: string;
    academic_year_id?: string;
    status?: MembershipStatus;
    orderBy?: "joined_at" | "created_at" | "status";
    orderDirection?: "asc" | "desc";
    pageSize?: number;
  };
};

export function MemberFilterBar({ academicYears, query }: Props) {
  const clearSearchQuery = buildQueryString({
    user_id: query.user_id,
    userListReturnTo: query.userListReturnTo,
    academic_year_id: query.academic_year_id,
    status: query.status,
    orderBy: query.orderBy,
    orderDirection: query.orderDirection,
    pageSize: query.pageSize,
  });
  const clearSearchHref = clearSearchQuery ? `${BASE_PATH}?${clearSearchQuery}` : BASE_PATH;
  const activeFilterCount = [query.academic_year_id, query.status].filter(Boolean).length;
  const clearFiltersHref = buildOwnedQueryHref({
    basePath: BASE_PATH,
    appliedQuery: query,
    ownedKeys: ["academic_year_id", "status"],
    changes: {},
  });

  return (
    <AdminToolbar className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <form id="admin-membership-search-form" method="GET" action={BASE_PATH} aria-label="搜尋社員資格" className={`${adminSearchRowClassName} col-span-full lg:col-span-1`}>
        <PreservedQueryFields query={query} ownedKeys={["search"]} />
        <ClearableSearchInput
          initialValue={query.search}
          clearHref={clearSearchHref}
          name="search"
          placeholder="搜尋使用者姓名、學號或 Email"
          aria-label="搜尋使用者"
          className="w-full"
        />
        <Button type="submit" variant="primary" className="px-3">搜尋</Button>
      </form>
      <QueryFilterDisclosure label={activeFilterCount ? `篩選 (${activeFilterCount})` : "篩選"} panelClassName="lg:min-w-72">
        <QueryFilterForm
          method="GET"
          action={BASE_PATH}
          appliedQuery={query}
          ownedKeys={["academic_year_id", "status"]}
          clearHref={clearFiltersHref}
          className="grid gap-3"
        >
          <PreservedQueryFields query={query} ownedKeys={["academic_year_id", "status"]} />
          <FilterSelect name="academic_year_id" label="學年度" defaultValue={query.academic_year_id}>
            <option value="">全部學年度</option>
            {academicYears.map((year) => <option key={year.id} value={year.id}>{year.year} 學年度</option>)}
          </FilterSelect>
          <FilterSelect name="status" label="狀態" defaultValue={query.status}>
            <option value="">全部狀態</option><option value="active">有效</option><option value="expired">已結束</option><option value="cancelled">已撤銷</option>
          </FilterSelect>
        </QueryFilterForm>
      </QueryFilterDisclosure>
      <AdminMobileSort action={BASE_PATH} query={query} fields={SORT_LABELS} className="col-start-2" />
    </AdminToolbar>
  );
}

function FilterSelect({ name, label, defaultValue, children }: { name: string; label: string; defaultValue?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-(--text-primary)">
      {label}
      <Select name={name} defaultValue={defaultValue ?? ""} className="w-full">
        {children}
      </Select>
    </label>
  );
}
