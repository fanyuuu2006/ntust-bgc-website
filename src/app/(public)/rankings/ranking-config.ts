import type { BoardGameRanking } from "@/repositories/board-game-statistics.repository";

export const BOARD_GAME_RANKINGS: ReadonlyArray<{
  key: BoardGameRanking;
  label: string;
  description: string;
}> = [
  { key: "popular", label: "綜合", description: "依綜合指數排行。" },
  { key: "rating", label: "評分", description: "依評分表現排行，並考量評分人數。" },
  { key: "reviews", label: "評論", description: "依文字評論數排行。" },
  { key: "borrowed", label: "借用", description: "依完成借用次數排行。" },
];

export const BOARD_GAME_RANKING_PAGE_SIZE = 20;

export function getBoardGameRanking(key: string | undefined) {
  return BOARD_GAME_RANKINGS.find((ranking) => ranking.key === key) ?? BOARD_GAME_RANKINGS[0];
}
