import { withServerErrorReference } from "@/libs/observability/server-render";
import { buildAdminListHref, buildAdminReturnHref } from "@/utils/admin-return";
import { AdminListSection } from "@/components/(admin)/admin/AdminListSection";
import { AdminMobileSort } from "@/components/(admin)/admin/AdminMobileSort";
import { AdminToolbar, adminSearchRowClassName } from "@/components/(admin)/admin/AdminToolbar";
import { ClearableSearchInput } from "@/components/query/ClearableSearchInput";
import { ImmediateQuerySelect } from "@/components/query/ImmediateQuerySelect";
import { PreservedQueryFields } from "@/components/query/PreservedQueryFields";
import { QueryEmptyState } from "@/components/query/QueryEmptyState";
import { HeadingSection, adminPageGutter } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { SortableTableHeader } from "@/components/(admin)/admin/SortableTableHeader";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { usersService } from "@/services/users/users.service";
import {
  normalizePageSizeOption,
  readSingleQueryValue,
  type QueryParamValue,
} from "@/libs/query-params";
import { formatDateTime } from "@/utils/date";
import { parsePage } from "@/utils/pagination";
import { UserAvatar } from "@/components/UserAvatar";
import { EmailVerificationBadge } from "@/components/(admin)/admin/users/EmailVerificationBadge";
import { AdminUserIdentity } from "@/components/(admin)/admin/users/AdminUserIdentity";
import { AdminExportMenu } from "@/components/(admin)/admin/exports/AdminExportMenu";
import { normalizeAdminUserEmailVerification } from "./query";

type Props = {
  searchParams: Promise<{
    search?: QueryParamValue;
    page?: QueryParamValue;
    pageSize?: QueryParamValue;
    orderBy?: QueryParamValue;
    orderDirection?: QueryParamValue;
    emailVerification?: QueryParamValue;
  }>;
};

const BASE_PATH = "/admin/users";
const SORT_FIELDS = ["name", "created_at"] as const;
const SORT_LABELS = { name: "使用者名稱", created_at: "建立時間" } as const;
const MISSING_VALUE = "尚未填寫";

async function AdminUsersPage({ searchParams }: Props) {
  const rawParams = await searchParams;
  const params = {
    search: readSingleQueryValue(rawParams.search),
    page: readSingleQueryValue(rawParams.page),
    pageSize: readSingleQueryValue(rawParams.pageSize),
    orderBy: readSingleQueryValue(rawParams.orderBy),
    orderDirection: readSingleQueryValue(rawParams.orderDirection),
    emailVerification: normalizeAdminUserEmailVerification(
      rawParams.emailVerification,
    ),
  };
  const page = parsePage(params.page);
  const pageSize = normalizePageSizeOption(params.pageSize, [10, 20, 50, 100], 20);
  const orderBy = SORT_FIELDS.includes(
    params.orderBy as (typeof SORT_FIELDS)[number],
  )
    ? (params.orderBy as (typeof SORT_FIELDS)[number])
    : "created_at";
  const orderDirection = params.orderDirection === "asc" ? "asc" : "desc";
  const users = await usersService.listForAdmin({
    page,
    pageSize,
    search: params.search?.trim() || undefined,
    emailVerification: params.emailVerification,
    orderBy,
    orderDirection,
  });
  const query = {
    search: params.search,
    page: String(page),
    pageSize: String(pageSize),
    orderBy,
    orderDirection,
    emailVerification: params.emailVerification,
  };
  const clearSearchParams = new URLSearchParams();
  if (params.orderBy) clearSearchParams.set("orderBy", params.orderBy);
  if (params.orderDirection) {
    clearSearchParams.set("orderDirection", params.orderDirection);
  }
  if (params.pageSize) clearSearchParams.set("pageSize", params.pageSize);
  if (params.emailVerification) {
    clearSearchParams.set("emailVerification", params.emailVerification);
  }
  const clearSearchHref = clearSearchParams.size
    ? BASE_PATH + "?" + clearSearchParams
    : BASE_PATH;
  const returnTo = buildAdminListHref(BASE_PATH, {
    search: query.search,
    emailVerification: query.emailVerification,
    page: page > 1 ? page : undefined,
    pageSize: pageSize !== 20 ? pageSize : undefined,
    orderBy: orderBy !== "created_at" ? orderBy : undefined,
    orderDirection: orderDirection !== "desc" ? orderDirection : undefined,
  });

  return (
    <>
      <HeadingSection
        collection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { label: "使用者管理" }]} />}
        title="使用者管理"
        description="管理網站帳號與個人基本資料。"
        actions={<AdminExportMenu domain="users" />}
      />

      <section className={`${adminPageGutter} space-y-3 pb-6`}>
        <AdminToolbar className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 lg:grid-cols-[minmax(0,1fr)_11rem]">
          <form
            className={`${adminSearchRowClassName} col-span-full lg:col-span-1`}
            aria-label="搜尋使用者"
          >
            <PreservedQueryFields query={query} ownedKeys={["search"]} />
            <ClearableSearchInput
              initialValue={params.search}
              clearHref={clearSearchHref}
              name="search"
              placeholder="搜尋使用者名稱、姓名、Email 或學號"
              aria-label="搜尋使用者"
              className="w-full sm:flex-1"
            />
            <Button type="submit" variant="primary" className="w-full sm:w-auto">
              搜尋
            </Button>
          </form>
          <ImmediateQuerySelect
            appliedQuery={query}
            basePath={BASE_PATH}
            queryKey="emailVerification"
            value={params.emailVerification ?? ""}
            aria-label="Email 驗證狀態"
            className="w-full"
          >
            <option value="">全部驗證狀態</option>
            <option value="verified">已驗證</option>
            <option value="unverified">尚未驗證</option>
          </ImmediateQuerySelect>
          <AdminMobileSort action={BASE_PATH} query={query} fields={SORT_LABELS} />
        </AdminToolbar>

        <PaginatedCollection page={page} pageSize={pageSize} total={users.total} totalPages={users.totalPages} basePath={BASE_PATH} pageSizeOptions={[10, 20, 50, 100]} query={query} paginationClassName="p-4">
        {users.data.length === 0 &&
        Boolean(params.search?.trim() || params.emailVerification || page > 1) ? (
          <QueryEmptyState
            title="找不到符合條件的使用者"
            description="請調整搜尋條件後再試。"
            clearHref={BASE_PATH}
          />
        ) : users.data.length === 0 ? (
          <EmptyState
            title="目前沒有使用者"
          />
        ) : (
          <>
            <div className="grid gap-3 lg:hidden">
              {users.data.map((user) => (
                <Card key={user.id} className="min-w-0 space-y-3 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <UserAvatar user={user} className="size-10 shrink-0 rounded-full" />
                    <AdminUserIdentity
                      identity={{
                        ...user,
                        real_name: user.profile?.real_name ?? null,
                        student_id: user.profile?.student_id ?? null,
                      }}
                      variant="mobile"
                      className="flex-1"
                    />
                    <div className="shrink-0">
                      <EmailVerificationBadge verifiedAt={user.email_verified_at} closedAt={user.closed_at} />
                    </div>
                  </div>
                  <p className="min-w-0 wrap-anywhere text-sm text-(--text-muted)">
                    {user.closed_at ? "已註銷" : user.email}
                  </p>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <Info label="學號" value={user.profile?.student_id || MISSING_VALUE} />
                    <Info
                      label="系所／年級"
                      value={formatDepartmentGrade(
                        user.profile?.department,
                        user.profile?.grade,
                      )}
                    />
                  </dl>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 text-xs text-(--text-muted)">建立於 {formatDateTime(user.created_at)}</p>
                    <ButtonLink
                      href={buildAdminReturnHref(`/admin/users/${user.id}`, returnTo, BASE_PATH)}
                      variant="outline"
                      size="sm"
                    >
                      查看
                    </ButtonLink>
                  </div>
                </Card>
              ))}
            </div>

            <AdminListSection scrollLabel="使用者資料表捲動區" className="hidden lg:block">
              <Table aria-label="使用者" className="min-w-272">
                <TableHeader>
                  <TableRow>
                    <SortableTableHeader
                      label={SORT_LABELS.name}
                      column="name"
                      basePath={BASE_PATH}
                      query={query}
                    />
                    <TableHead>Email</TableHead>
                    <TableHead>Email 驗證</TableHead>
                    <TableHead>學號</TableHead>
                    <TableHead>系所／年級</TableHead>
                    <SortableTableHeader
                      label={SORT_LABELS.created_at}
                      column="created_at"
                      basePath={BASE_PATH}
                      query={query}
                    />
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.data.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="w-64 max-w-64 min-w-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <UserAvatar user={user} className="size-9 shrink-0 rounded-full" />
                          <AdminUserIdentity
                            identity={{
                              ...user,
                              real_name: user.profile?.real_name ?? null,
                              student_id: user.profile?.student_id ?? null,
                            }}
                            className="flex-1"
                          />
                        </div>
                      </TableCell>
                      <TableCell className="max-w-56 break-all text-(--text-muted)">
                        {user.closed_at ? "已註銷" : user.email}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <EmailVerificationBadge
                          verifiedAt={user.email_verified_at} closedAt={user.closed_at}
                        />
                      </TableCell>
                      <TableCell>{user.profile?.student_id || MISSING_VALUE}</TableCell>
                      <TableCell>
                        {formatDepartmentGrade(
                          user.profile?.department,
                          user.profile?.grade,
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDateTime(user.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <ButtonLink href={buildAdminReturnHref(`/admin/users/${user.id}`, returnTo, BASE_PATH)} variant="outline" size="sm">
                          查看
                        </ButtonLink>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </AdminListSection>
          </>
        )}

        </PaginatedCollection>
      </section>
    </>
  );
}

function formatDepartmentGrade(
  department: string | null | undefined,
  grade: string | null | undefined,
) {
  return [department, grade].filter(Boolean).join(" ／ ") || MISSING_VALUE;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-(--text-muted)">{label}</dt>
      <dd className="mt-0.5 wrap-anywhere">{value}</dd>
    </div>
  );
}

export default withServerErrorReference(AdminUsersPage, "/admin/users");
