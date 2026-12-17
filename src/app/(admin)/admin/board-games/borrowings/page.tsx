import { notFound } from "next/navigation";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { AdminRelatedUserContext } from "@/components/(admin)/admin/users/AdminRelatedUserContext";
import { HeadingSection } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { AdminBorrowingFilters } from "@/components/(admin)/admin/borrowings/AdminBorrowingFilters";
import { AdminBorrowingList } from "@/components/(admin)/admin/borrowings/AdminBorrowingList";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { PaginationSummary } from "@/components/Pagination/PaginationSummary";
import { listBorrowingsQuerySchema } from "@/services/board-games/board-games.schema";
import { boardGamesService } from "@/services/board-games/board-games.service";
import { AdminExportMenu } from "@/components/(admin)/admin/exports/AdminExportMenu";
import { readAdminUserContext } from "@/utils/admin-user-context";
import { buildAdminListHref } from "@/utils/admin-return";

const BASE_PATH = "/admin/board-games/borrowings";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function AdminBorrowingsPage({ searchParams }: Props) {
  const params = await searchParams;
  const context = readAdminUserContext(params);
  if (!context) notFound();
  const { userHref, ...userFilter } = context;
  const parsed = listBorrowingsQuerySchema.safeParse(params);
  const query = { ...(parsed.success ? parsed.data : {}), ...userFilter };
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const borrowings = await boardGamesService.listBorrowings({
    ...query,
    page,
    pageSize,
  });

  return (
    <>
      <HeadingSection
        collection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { href: "/admin/board-games", label: "桌遊管理" }, { label: "桌遊借用管理" }]} />}
        title="桌遊借用管理"
        description="管理社員借用申請，並確認借出與歸還。"
        actions={<AdminExportMenu domain="borrowings" />}
      />
      <section className="space-y-3 px-4 pb-6 sm:px-6 lg:px-8">
        <AdminRelatedUserContext userHref={userHref} clearHref={BASE_PATH} />
        <AdminBorrowingFilters query={query} />
        <PaginatedCollection
          summary={null}
          page={page}
          pageSize={pageSize}
          total={borrowings.total}
          totalPages={borrowings.totalPages}
          basePath={BASE_PATH}
          pageSizeOptions={[10, 20, 50, 100]}
          query={{ ...query, page }}
          paginationClassName="p-4"
        >
          <AdminBorrowingList
            borrowingListHref={userHref ? buildAdminListHref(BASE_PATH, { ...query, page, pageSize }) : undefined}
            userListReturnTo={userFilter.userListReturnTo}
            clearHref={userHref ? buildAdminListHref(BASE_PATH, userFilter) : undefined}
            summary={<PaginationSummary page={page} pageSize={pageSize} total={borrowings.total} totalPages={borrowings.totalPages} />}
            borrowings={borrowings.data}
            hasQuery={Boolean(
              query.overdue ||
                query.search ||
                query.status ||
                query.open ||
                query.board_game_id ||
                page > 1,
            )}
          />
        </PaginatedCollection>
      </section>
    </>
  );
}

export default withServerErrorReference(AdminBorrowingsPage, "/admin/board-games/borrowings");
