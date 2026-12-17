import { notFound } from "next/navigation";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { AdminRelatedUserContext } from "@/components/(admin)/admin/users/AdminRelatedUserContext";
import { z } from "zod";
import { AdminToolbar, adminSearchRowClassName } from "@/components/(admin)/admin/AdminToolbar";
import { ClearableSearchInput } from "@/components/query/ClearableSearchInput";
import { ImmediateQuerySelect } from "@/components/query/ImmediateQuerySelect";
import { PreservedQueryFields } from "@/components/query/PreservedQueryFields";
import { HeadingSection } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { OfficerActions } from "@/components/(admin)/admin/officers/OfficerActions";
import { OfficerRecords } from "@/components/(admin)/admin/officers/OfficerRecords";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { Button } from "@/components/ui/Button";
import { membershipService } from "@/services/memberships/memberships.service";
import { officerPositionsService } from "@/services/officer-positions/officer-positions.service";
import {
  normalizePageSizeOption,
  readSingleQueryValue,
  type QueryParamValue,
} from "@/libs/query-params";
import { parsePage } from "@/utils/pagination";
import { AdminExportMenu } from "@/components/(admin)/admin/exports/AdminExportMenu";
import { readAdminUserContext } from "@/utils/admin-user-context";
import { buildQueryString } from "@/utils/url";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

async function OfficersPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: QueryParamValue;
    academicYearId?: QueryParamValue;
    page?: QueryParamValue;
    pageSize?: QueryParamValue;
    user_id?: QueryParamValue;
    userListReturnTo?: QueryParamValue;
  }>;
}) {
  const rawParams = await searchParams;
  const context = readAdminUserContext(rawParams);
  if (!context) notFound();
  const { userHref, ...userFilter } = context;
  const academicYearCandidate = readSingleQueryValue(rawParams.academicYearId);
  const params = {
    search: readSingleQueryValue(rawParams.search),
    academicYearId: z.uuid().safeParse(academicYearCandidate).success
      ? academicYearCandidate
      : undefined,
    page: readSingleQueryValue(rawParams.page),
    pageSize: readSingleQueryValue(rawParams.pageSize),
  };
  const page = parsePage(params.page);
  const pageSize = normalizePageSizeOption(params.pageSize, PAGE_SIZE_OPTIONS, 20);
  const [years, officers] = await Promise.all([
    membershipService.listAcademicYears(),
    officerPositionsService.listForAdmin({
      page,
      pageSize,
      academicYearId: params.academicYearId,
      userId: userFilter.user_id,
      search: params.search?.trim() || undefined,
    }),
  ]);
  const query = { ...userFilter, search: params.search, academicYearId: params.academicYearId, pageSize };
  const clearSearchParams = buildQueryString(query, { search: undefined });
  const clearSearchHref = `/admin/officers?${clearSearchParams}`;

  return (
    <>
      <HeadingSection
        collection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { label: "幹部管理" }]} />}
        title="幹部管理"
        description="管理各學年度的幹部紀錄。"
        actions={<><AdminExportMenu domain="officers" years={years} /><OfficerActions years={years} /></>}
      />
      <section className="space-y-3 px-4 pb-6 sm:px-6 lg:px-8">
        <AdminRelatedUserContext userHref={userHref} clearHref="/admin/officers" />
        <AdminToolbar className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_12rem] md:items-center">
          <form className={adminSearchRowClassName} aria-label="搜尋幹部職位">
            <PreservedQueryFields query={query} ownedKeys={["search"]} />
            <ClearableSearchInput initialValue={params.search} clearHref={clearSearchHref} name="search" placeholder="搜尋姓名、帳號、學號、Email 或職位" aria-label="搜尋幹部" className="w-full" />
            <Button type="submit" variant="primary" className="w-full sm:w-auto">搜尋</Button>
          </form>
            <ImmediateQuerySelect appliedQuery={query} basePath="/admin/officers" queryKey="academicYearId" value={params.academicYearId ?? ""} aria-label="學年度" className="w-full">
              <option value="">全部學年度</option>
              {years.map((year) => <option key={year.id} value={year.id}>{year.year} 學年度</option>)}
            </ImmediateQuerySelect>
        </AdminToolbar>
        <PaginatedCollection page={page} pageSize={pageSize} total={officers.total} totalPages={officers.totalPages} basePath="/admin/officers" pageSizeOptions={PAGE_SIZE_OPTIONS} query={query}>
        <OfficerRecords
          officers={officers.data}
          years={years}
          hasQuery={Boolean(params.search || params.academicYearId || page > 1)}
          clearHref={userHref ? `/admin/officers?${buildQueryString(userFilter)}` : undefined}
        />
        </PaginatedCollection>
      </section>
    </>
  );
}

export default withServerErrorReference(OfficersPage, "/admin/officers");
