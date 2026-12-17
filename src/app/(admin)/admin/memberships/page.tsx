import { notFound } from "next/navigation";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { AdminRelatedUserContext } from "@/components/(admin)/admin/users/AdminRelatedUserContext";
import { HeadingSection, adminPageGutter } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { MembershipCreateButton } from "@/components/(admin)/admin/memberships/MembershipCreateButton";
import { MembershipRecords } from "@/components/(admin)/admin/memberships/MembershipRecords";
import { MemberFilterBar } from "@/components/(admin)/admin/memberships/MembershipFilterBar";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { PaginationSummary } from "@/components/Pagination/PaginationSummary";
import { ButtonLink } from "@/components/ui/Button";
import { listAdminMembershipsQuerySchema } from "@/services/memberships/memberships.schema";
import { membershipService } from "@/services/memberships/memberships.service";
import { AdminExportMenu } from "@/components/(admin)/admin/exports/AdminExportMenu";
import { readAdminUserContext } from "@/utils/admin-user-context";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function MembershipsPage({ searchParams }: Props) {
  const params = await searchParams;
  const context = readAdminUserContext(params);
  if (!context) notFound();
  const { userHref, ...userFilter } = context;
  const parsed = listAdminMembershipsQuerySchema.safeParse(params);
  const filters = parsed.success ? parsed.data : {};
  const query = {
    ...filters,
    ...userFilter,
    orderBy: filters.orderBy ?? "joined_at" as const,
    orderDirection: filters.orderDirection ?? "desc" as const,
  };
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const [years, memberships] = await Promise.all([
    membershipService.listAcademicYears(),
    membershipService.listAdminMemberships({ ...query, page, pageSize }),
  ]);
  return (
    <>
      <HeadingSection
        collection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { label: "社員資格管理" }]} />}
        title="社員資格管理"
        description="管理使用者各學年度的社員資格。"
        actions={
          <>
            <AdminExportMenu domain="memberships" years={years} />
            <ButtonLink
              href="/admin/memberships/register-keys"
              variant="text"
            >
              註冊序號管理
            </ButtonLink>
            <MembershipCreateButton years={years} />
          </>
        }
      />
      <section className={`${adminPageGutter} space-y-3 pb-6`}>
        <AdminRelatedUserContext userHref={userHref} clearHref="/admin/memberships" />
        <MemberFilterBar
          academicYears={years}
          query={query}
        />
        <PaginatedCollection
          summary={null}
          className="space-y-3"
          page={page}
          pageSize={pageSize}
          total={memberships.total}
          totalPages={memberships.totalPages}
          basePath="/admin/memberships"
          pageSizeOptions={[10, 20, 50, 100]}
          query={{ ...query, page }}
          paginationClassName="p-4"
        >
          <MembershipRecords
            summary={<PaginationSummary page={page} pageSize={pageSize} total={memberships.total} totalPages={memberships.totalPages} />}
            key={JSON.stringify({ ...query, page, pageSize })}
            memberships={memberships.data}
            years={years}
            query={query}
          />
        </PaginatedCollection>
      </section>
    </>
  );
}

export default withServerErrorReference(MembershipsPage, "/admin/memberships");
