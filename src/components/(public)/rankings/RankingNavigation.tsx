"use client";

import Link, { useLinkStatus } from "next/link";

import { BOARD_GAME_RANKINGS } from "@/app/(public)/rankings/ranking-config";
import type { BoardGameRanking } from "@/repositories/board-game-statistics.repository";
import { cn } from "@/utils/className";

function RankingLinkStatus() {
  const { pending } = useLinkStatus();

  return (
    <>
      <span role="status" className="sr-only">{pending ? "載入排行中" : null}</span>
      {pending ? <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-(--interactive-surface-hover)" /> : null}
    </>
  );
}

function buildRankingHref(basePath: string, ranking: BoardGameRanking, search?: string, pageSize?: number) {
  const params = new URLSearchParams();
  if (ranking !== "popular") params.set("ranking", ranking);
  if (search) params.set("q", search);
  if (pageSize && pageSize !== 20) params.set("pageSize", String(pageSize));
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function RankingNavigation({ active, basePath = "/rankings/board-games", search, pageSize }: {
  active: BoardGameRanking;
  basePath?: string;
  search?: string;
  pageSize?: number;
}) {
  return (
    <nav aria-label="桌遊排行榜類型" className="min-w-0 max-w-full">
      <ul className="flex flex-wrap border-b border-(--border-muted)">
        {BOARD_GAME_RANKINGS.map((ranking) => {
          const isActive = active === ranking.key;

          return (
            <li key={ranking.key} className="shrink-0">
              <Link
                href={buildRankingHref(basePath, ranking.key, search, pageSize)}
                aria-label={ranking.label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative -mb-px inline-flex min-h-11 items-center justify-center whitespace-nowrap border-b-2 px-3 text-center text-sm font-medium transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus-ring) sm:px-4",
                  isActive
                    ? "border-(--interactive-primary) text-(--interactive-primary)"
                    : "border-transparent text-(--text-muted) hover:border-(--border-default) hover:text-(--text-primary)",
                )}
              >
                <RankingLinkStatus />
                <span className="relative">{ranking.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
