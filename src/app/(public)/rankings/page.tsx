import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BoardGameRankingList } from "@/components/(public)/rankings/BoardGameRankingList";
import { ReviewRankingList } from "@/components/(public)/rankings/ReviewRankingList";
import { ReviewContributorRankingList } from "@/components/(public)/rankings/ReviewContributorRankingList";
import { RankingNavigation } from "@/components/(public)/rankings/RankingNavigation";
import { PageHeader } from "@/components/PageHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { createPublicMetadata } from "@/libs/seo";
import { boardGamesService } from "@/services/board-games/board-games.service";
import { reviewsService } from "@/services/reviews/reviews.service";
import { reviewContributorRankingsService } from "@/services/rankings/review-contributor-rankings.service";
import { getBoardGameRanking } from "./ranking-config";

type RankingsPageProps = { searchParams: Promise<{ ranking?: string | string[] }> };

const BASE_METADATA = createPublicMetadata({
  title: "排行榜",
  description: "探索大家喜愛的桌遊與心得排行。",
  canonical: "/rankings",
});

async function generateMetadataContent({ searchParams }: RankingsPageProps): Promise<Metadata> {
  const ranking = (await searchParams).ranking;
  return { ...BASE_METADATA, ...(ranking === undefined || ranking === "popular" ? {} : { robots: { index: false, follow: true } }) };
}

async function RankingsPage({ searchParams }: RankingsPageProps) {
  const rawRanking = (await searchParams).ranking;
  const ranking = getBoardGameRanking(typeof rawRanking === "string" ? rawRanking : undefined);
  const [result, reviewResult, contributorResult] = await Promise.all([
    boardGamesService.listBoardGameRankings(ranking.key, { page: 1, pageSize: 3 }),
    reviewsService.listPopularRankings({ page: 1, pageSize: 3 }),
    reviewContributorRankingsService.list({ page: 1, pageSize: 3 }),
  ]);

  return (
    <section className="container py-8">
      <PageHeader breadcrumb={<Breadcrumbs items={[{ href: "/", label: "首頁" }, { label: "排行榜" }]} />} title="排行榜" description="探索大家喜愛的桌遊與心得排行。" />

      <div className="mt-6 grid items-start gap-10 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:gap-8">
        <section className="min-w-0" aria-labelledby="board-game-ranking-heading">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="board-game-ranking-heading" className="text-lg font-bold text-(--text-primary)">桌遊排行</h2>
            <Link href={ranking.key === "popular" ? "/rankings/board-games" : `/rankings/board-games?ranking=${ranking.key}`} aria-label="完整排行，桌遊" className="inline-flex min-h-11 shrink-0 items-center gap-1 px-1 text-sm font-medium text-(--interactive-primary) hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)">
              完整排行 <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <p className="mt-1 text-sm text-(--text-muted)">{ranking.description}</p>
          <div className="mt-4"><RankingNavigation active={ranking.key} basePath="/rankings" /></div>
          <div className="mt-4 rounded-2xl border border-(--border-default) bg-(--surface-default) px-3 sm:px-5">
            <BoardGameRankingList items={result.data} ranking={ranking.key} compact />
          </div>
        </section>

        <div className="min-w-0 space-y-8">
          <section aria-labelledby="contributor-ranking-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="contributor-ranking-heading" className="text-lg font-bold text-(--text-primary)">評論貢獻排行</h2>
              <Link href="/rankings/contributors" aria-label="完整排行，評論貢獻" className="inline-flex min-h-11 shrink-0 items-center gap-1 px-1 text-sm font-medium text-(--interactive-primary) hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)">
                完整排行 <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <div className="mt-4 rounded-2xl border border-(--border-default) bg-(--surface-default) px-3 sm:px-5">
              <ReviewContributorRankingList items={contributorResult.data} />
            </div>
          </section>

          <section aria-labelledby="review-ranking-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="review-ranking-heading" className="text-lg font-bold text-(--text-primary)">熱門評論</h2>
              <Link href="/rankings/reviews" aria-label="完整排行，熱門評論" className="inline-flex min-h-11 shrink-0 items-center gap-1 px-1 text-sm font-medium text-(--interactive-primary) hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)">
                完整排行 <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <div className="mt-4 rounded-2xl border border-(--border-default) bg-(--surface-default) px-3 sm:px-5">
              <ReviewRankingList items={reviewResult.data} compact />
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}

export const generateMetadata = withServerErrorReference(generateMetadataContent, "/rankings");
export default withServerErrorReference(RankingsPage, "/rankings");
