import { withServerErrorReference } from "@/libs/observability/server-render";
import { boardGamesService } from "@/services/board-games/board-games.service";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { BoardGameSearchForm } from "@/components/(public)/board-games/BoardGameSearchForm";
import { BoardGameGrid } from "@/components/(public)/board-games/BoardGameGrid";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { redirect } from "next/navigation";
import { classifyQuerySeo } from "@/libs/query-seo";
import type { Metadata } from "next";
import {
  BASE_PATH,
  PAGE_SIZE_OPTIONS,
  SORT_OPTIONS,
} from "./constants";
import type { BoardGamesQuery } from "./types";
import {
  normalizePublicBoardGamesQuery,
  type PublicBoardGamesSearchParams,
} from "./query";
import { buildBoardGameDiscoveryPath } from "./discovery-return";
import { createPublicMetadata } from "@/libs/seo";

const BOARD_GAMES_METADATA = createPublicMetadata({
  title: "桌遊",
  description: "探索臺科大桌遊社的桌遊，查看分類、位置與借用資訊。",
  canonical: "/board-games",
});

type BoardGamesPageProps = {
  searchParams: Promise<PublicBoardGamesSearchParams>;
};

async function generateMetadataContent({
  searchParams,
}: BoardGamesPageProps): Promise<Metadata> {
  const params = await searchParams;
  const { indexable } = classifyQuerySeo(params, {
    page: "1",
    pageSize: String(PAGE_SIZE_OPTIONS[0]),
    sort: SORT_OPTIONS[0].key,
  });

  return {
    ...BOARD_GAMES_METADATA,
    ...(indexable
      ? {}
      : { robots: { index: false, follow: true } }),
  };
}

async function BoardGamesPage({
  searchParams,
}: BoardGamesPageProps) {
  const params = await searchParams;
  const normalizedQuery = normalizePublicBoardGamesQuery(params);
  const {
    page,
    pageSize,
    search,
    statuses,
    categoryIds,
    locationIds,
    sortOption,
  } = normalizedQuery;

  const query: BoardGamesQuery = {
    search,
    status: statuses.length > 0 ? statuses : undefined,
    category: categoryIds.length > 0 ? categoryIds : undefined,
    location: locationIds.length > 0 ? locationIds : undefined,
    sort: sortOption.key,
    orderBy: sortOption.orderBy,
    orderDirection: sortOption.orderDirection,
  };
  const hasActiveQuery =
    Boolean(search) ||
    statuses.length > 0 ||
    categoryIds.length > 0 ||
    locationIds.length > 0 ||
    page > 1;

  const [categories, locations, boardGames] = await Promise.all([
    boardGamesService.listCategories(),
    boardGamesService.listLocations(),
    boardGamesService.listBoardGameDiscovery({
      page,
      pageSize,
      search,
      status: query.status,
      category_ids: query.category,
      location_ids: query.location,
      orderBy: query.orderBy,
      orderDirection: query.orderDirection,
    }),
  ]);
  const lastPage = Math.max(1, boardGames.totalPages);
  if (page > lastPage) redirect(buildBoardGameDiscoveryPath({ ...normalizedQuery, page: lastPage }));

  return (
    <section>
      <div className="container py-8">
        <PageHeader
          title="桌遊"
          description="探索社團桌遊，找到下一款想玩的遊戲。"
          actions={
            <Link href="/board-games/suggest" className="inline-flex min-h-11 items-center text-sm text-(--action) underline underline-offset-4">
              找不到想玩的桌遊？
            </Link>
          }
        />

        <div className="mt-6 min-w-0">
          <BoardGameSearchForm
            categories={categories}
            locations={locations}
            query={query}
            pageSize={pageSize}
            showClearConditions={boardGames.total > 0 || !hasActiveQuery}
          />
        </div>

        <PaginatedCollection
          className="mt-4 sm:space-y-6"
          page={page}
          pageSize={pageSize}
          total={boardGames.total}
          totalPages={boardGames.totalPages}
          basePath={BASE_PATH}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          query={{ search, status: query.status, category: query.category, location: query.location, sort: query.sort }}
          itemLabel="款桌遊"
        >
        <div>
          <BoardGameGrid
            boardGames={boardGames.data}
            hasActiveQuery={hasActiveQuery}
            returnTo={buildBoardGameDiscoveryPath(normalizedQuery)}
          />
        </div>

        </PaginatedCollection>
      </div>
    </section>
  );
}

export const generateMetadata = withServerErrorReference(generateMetadataContent, "/board-games");
export default withServerErrorReference(BoardGamesPage, "/board-games");
