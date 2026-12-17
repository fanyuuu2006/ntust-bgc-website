import { withServerErrorReference } from "@/libs/observability/server-render";
import { AdminToolbar, adminSearchRowClassName } from "@/components/(admin)/admin/AdminToolbar";
import { ClearableSearchInput } from "@/components/query/ClearableSearchInput";
import { CategoryCreateAction } from "@/components/(admin)/admin/board-games/categories/CategoryCreateAction";
import { CategoryRecords } from "@/components/(admin)/admin/board-games/categories/CategoryRecords";
import { HeadingSection } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { Button } from "@/components/ui/Button";
import { boardGamesService } from "@/services/board-games/board-games.service";
import {
  normalizePageSizeOption,
  readSingleQueryValue,
  type QueryParamValue,
} from "@/libs/query-params";
import { parsePage } from "@/utils/pagination";

async function BoardGameCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: QueryParamValue; page?: QueryParamValue; pageSize?: QueryParamValue }>;
}) {
  const rawParams = await searchParams;
  const params = {
    search: readSingleQueryValue(rawParams.search),
    page: readSingleQueryValue(rawParams.page),
    pageSize: readSingleQueryValue(rawParams.pageSize),
  };
  const page = parsePage(params.page);
  const pageSize = normalizePageSizeOption(params.pageSize, [10, 20, 50, 100], 20);
  const categories = await boardGamesService.listCategoriesForAdmin({
    search: params.search?.trim() || undefined,
    page,
    pageSize,
  });
  const usageCounts = await boardGamesService.countBoardGamesByCategoryIds(
    categories.data.map((category) => category.id),
  );
  const items = categories.data.map((category) => ({
    ...category,
    count: usageCounts[category.id] ?? 0,
  }));
  const clearSearchHref = params.pageSize
    ? "/admin/board-games/categories?pageSize=" + params.pageSize
    : "/admin/board-games/categories";

  return (
    <>
      <HeadingSection
        collection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { href: "/admin/board-games", label: "桌遊管理" }, { label: "桌遊分類管理" }]} />}
        title="桌遊分類管理"
        description="維護桌遊分類；仍有桌遊使用的分類不可刪除。"
        actions={<CategoryCreateAction />}
      />
      <section className="space-y-3 px-4 pb-6 sm:px-6 lg:px-8">
        <form>
          <input type="hidden" name="page" value="1" />
          <input type="hidden" name="pageSize" value={pageSize} />
          <AdminToolbar className={adminSearchRowClassName}>
            <ClearableSearchInput
              initialValue={params.search}
              clearHref={clearSearchHref}
              name="search"
              placeholder="搜尋桌遊分類"
              className="w-full sm:flex-1"
            />
            <Button type="submit" variant="primary" className="w-full sm:w-auto">搜尋</Button>
          </AdminToolbar>
        </form>
        <PaginatedCollection page={page} pageSize={pageSize} total={categories.total} totalPages={categories.totalPages} basePath="/admin/board-games/categories" pageSizeOptions={[10, 20, 50, 100]} query={{ search: params.search }}>
          <CategoryRecords items={items} hasQuery={Boolean(params.search || page > 1)} />
        </PaginatedCollection>
      </section>
    </>
  );
}

export default withServerErrorReference(BoardGameCategoriesPage, "/admin/board-games/categories");
