import { withServerErrorReference } from "@/libs/observability/server-render";
import { AdminToolbar, adminSearchRowClassName } from "@/components/(admin)/admin/AdminToolbar";
import { ClearableSearchInput } from "@/components/query/ClearableSearchInput";
import { LocationCreateAction } from "@/components/(admin)/admin/board-games/locations/LocationCreateAction";
import { LocationRecords } from "@/components/(admin)/admin/board-games/locations/LocationRecords";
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

async function BoardGameLocationsPage({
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
  const locations = await boardGamesService.listLocationsForAdmin({
    search: params.search?.trim() || undefined,
    page,
    pageSize,
  });
  const usageCounts = await boardGamesService.countBoardGamesByLocationIds(
    locations.data.map((location) => location.id),
  );
  const items = locations.data.map((location) => ({
    ...location,
    count: usageCounts[location.id] ?? 0,
  }));
  const clearSearchHref = params.pageSize
    ? "/admin/board-games/locations?pageSize=" + params.pageSize
    : "/admin/board-games/locations";

  return (
    <>
      <HeadingSection
        collection
        breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { href: "/admin/board-games", label: "桌遊管理" }, { label: "桌遊位置管理" }]} />}
        title="桌遊位置管理"
        description="維護社產存放位置；仍有社產使用的位置不可刪除。"
        actions={<LocationCreateAction />}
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
              placeholder="搜尋桌遊位置"
              className="w-full sm:flex-1"
            />
            <Button type="submit" variant="primary" className="w-full sm:w-auto">搜尋</Button>
          </AdminToolbar>
        </form>
        <PaginatedCollection page={page} pageSize={pageSize} total={locations.total} totalPages={locations.totalPages} basePath="/admin/board-games/locations" pageSizeOptions={[10, 20, 50, 100]} query={{ search: params.search }}>
          <LocationRecords items={items} hasQuery={Boolean(params.search || page > 1)} />
        </PaginatedCollection>
      </section>
    </>
  );
}

export default withServerErrorReference(BoardGameLocationsPage, "/admin/board-games/locations");
