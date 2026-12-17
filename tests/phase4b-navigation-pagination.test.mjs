import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { load } from "./helpers/load-app-module.mjs";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");

const UUID = "11111111-1111-4111-8111-111111111111";

test("contextual Board Game returns normalize each real source family", () => {
  const { normalizeBoardGameReturnTo } = load(
    "src/libs/board-game-return.ts",
  );

  assert.equal(normalizeBoardGameReturnTo("/"), "/");
  assert.equal(normalizeBoardGameReturnTo("/dashboard"), "/dashboard");
  assert.equal(
    normalizeBoardGameReturnTo(
      `/board-games?page=8&pageSize=24&search=party&sort=rating%3Adesc&status=available&category=${UUID}`,
    ),
    `/board-games?page=8&pageSize=24&search=party&sort=rating%3Adesc&status=available&category=${UUID}`,
  );
  assert.equal(
    normalizeBoardGameReturnTo(
      "/borrowings?page=3&pageSize=20&search=castle&status=borrowed&sort=due_at%3Aasc",
    ),
    "/borrowings?page=3&pageSize=20&search=castle&status=borrowed&sort=due_at%3Aasc",
  );
  assert.equal(
    normalizeBoardGameReturnTo(
      "/profile?reviewPage=2&reviewSearch=party&reviewRating=5&reviewSort=highest",
    ),
    "/profile?reviewPage=2&reviewSearch=party&reviewRating=5&reviewSort=highest",
  );
  assert.equal(
    normalizeBoardGameReturnTo(
      `/profile/${UUID}?reviewPage=2&reviewSort=oldest`,
    ),
    `/profile/${UUID}?reviewPage=2&reviewSort=oldest`,
  );
  assert.equal(
    normalizeBoardGameReturnTo(
      `/admin/board-games/borrowings?page=2&pageSize=20&status=pending&user_id=${UUID}&orderBy=created_at&orderDirection=desc`,
    ),
    `/admin/board-games/borrowings?page=2&pageSize=20&status=pending&user_id=${UUID}&orderBy=created_at&orderDirection=desc`,
  );
});

test("contextual Board Game returns fail closed", () => {
  const { normalizeBoardGameReturnTo } = load(
    "src/libs/board-game-return.ts",
  );
  const rejected = [
    undefined,
    "https://example.com/board-games",
    "//example.com/board-games",
    "https://user:pass@local.invalid/board-games",
    "/login",
    "/register",
    "/verify-email/pending",
    "/api/health",
    "/settings",
    `/board-games/${UUID}`,
    "/profile/not-a-uuid",
    "/dashboard/anything",
    "/board-games?unknown=1",
    "/borrowings?unknown=1",
    "/profile?returnTo=%2F",
    "/#fragment",
    "/dashboard\u0000",
  ];
  for (const value of rejected) {
    assert.equal(normalizeBoardGameReturnTo(value), "/board-games");
  }
});

test("pagination summary models zero, single and multi-page datasets", () => {
  const { getPaginationSummary } = load(
    "src/components/Pagination/PaginationSummary.tsx",
  );

  assert.equal(getPaginationSummary({ page: 1, pageSize: 24, total: 0, totalPages: 0 }), null);
  assert.deepEqual(
    getPaginationSummary({ page: 1, pageSize: 24, total: 18, totalPages: 1 }),
    { start: 1, end: 18, total: 18, page: 1, totalPages: 1, paginated: false },
  );
  assert.deepEqual(
    getPaginationSummary({ page: 1, pageSize: 24, total: 607, totalPages: 26 }),
    { start: 1, end: 24, total: 607, page: 1, totalPages: 26, paginated: true },
  );
  assert.deepEqual(
    getPaginationSummary({ page: 8, pageSize: 24, total: 607, totalPages: 26 }),
    { start: 169, end: 192, total: 607, page: 8, totalPages: 26, paginated: true },
  );
  assert.deepEqual(
    getPaginationSummary({ page: 26, pageSize: 24, total: 607, totalPages: 26 }),
    { start: 601, end: 607, total: 607, page: 26, totalPages: 26, paginated: true },
  );
});

test("pagination keeps the current and boundary pages in a bounded window", () => {
  const { getPaginationPages } = load("src/utils/pagination.tsx");
  assert.deepEqual(getPaginationPages(1, 0), []);
  assert.deepEqual(getPaginationPages(2, 2), [1, 2]);
  assert.deepEqual(getPaginationPages(3, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(getPaginationPages(3, 6), [1, 2, 3, "end-gap", 6]);
  assert.deepEqual(getPaginationPages(9, 20), [1, "start-gap", 9, "end-gap", 20]);
  assert.deepEqual(getPaginationPages(20, 20), [1, "start-gap", 18, 19, 20]);
});

test("real Board Game entry points explicitly propagate contextual return URLs", async () => {
  const paths = [
    "src/app/(public)/board-games/page.tsx",
    "src/components/(public)/home/PopularBoardGamesSection.tsx",
    "src/components/(authenticated)/dashboard/DashboardBorrowingSummary.tsx",
    "src/components/(authenticated)/borrowings/BorrowingRecord.tsx",
    "src/components/(public)/profile/ProfileReviews.tsx",
  ];
  const sources = await Promise.all(paths.map(source));
  for (const content of sources) assert.match(content, /returnTo|buildBoardGameDetailHref/);

  const adminBorrowings = await source("src/components/(admin)/admin/borrowings/AdminBorrowingList.tsx");
  assert.match(adminBorrowings, /AdminBoardGameLink/);
  assert.doesNotMatch(adminBorrowings, /buildBoardGameDetailHref/);
});

test("detail review navigation preserves contextual return separately", async () => {
  const [page, reviews] = await Promise.all([
    source("src/app/(public)/board-games/[id]/page.tsx"),
    source("src/components/(public)/board-games/BoardGameReviews.tsx"),
  ]);
  assert.match(page, /normalizeBoardGameReturnTo/);
  assert.match(page, /<Breadcrumbs[\s\S]*href: BOARD_GAME_LIST_PATH, label:/);
  assert.match(page, /href=\{contextualReturn\.href\}/);
  assert.match(reviews, /preservedQuery = \{ returnTo \}/);
  assert.doesNotMatch(reviews, /returnTo:\s*review/);
});

test("board game return labels describe each validated destination", () => {
  const { normalizeBoardGameReturnTo, getBoardGameReturnLink, buildBoardGameDetailHref } = load("src/libs/board-game-return.ts");
  const resolveLink = (input) => getBoardGameReturnLink(normalizeBoardGameReturnTo(input));
  assert.equal(resolveLink(undefined), null);
  assert.equal(resolveLink("/"), null);
  assert.equal(resolveLink("/board-games?page=1&pageSize=24&sort=popular"), null);
  assert.equal(buildBoardGameDetailHref(UUID, "/board-games?page=1&pageSize=24&sort=popular"), `/board-games/${UUID}`);
  assert.deepEqual(resolveLink("/board-games?page=2&sort=name%3Aasc"), {
    href: "/board-games?page=2&sort=name%3Aasc", label: "返回原桌遊列表",
  });
  assert.equal(resolveLink(["/dashboard", "/borrowings"]), null);
  assert.equal(resolveLink("/board-games?page=2&page=3"), null);
  assert.equal(resolveLink("/board-games?search=%"), null);
  assert.equal(resolveLink("/board-games?status=available&status=borrowed")?.href, "/board-games?status=available&status=borrowed");
  assert.equal(resolveLink("https://example.com/profile"), null);
  assert.equal(resolveLink("/profile?returnTo=%2Fadmin"), null);
  assert.deepEqual(resolveLink("/profile?reviewPage=2&reviewSort=oldest"), {
    href: "/profile?reviewPage=2&reviewSort=oldest#profile-reviews", label: "返回個人檔案",
  });
  assert.deepEqual(resolveLink(`/profile/${UUID}?reviewRating=5`), {
    href: `/profile/${UUID}?reviewRating=5#profile-reviews`, label: "返回公開個人頁面",
  });
  assert.deepEqual(resolveLink("/borrowings?page=2&status=returned"), {
    href: "/borrowings?page=2&status=returned", label: "返回借用紀錄",
  });
  assert.deepEqual(resolveLink("/board-games?page=2&status=available"), {
    href: "/board-games?page=2&status=available", label: "返回桌遊搜尋與篩選結果",
  });
});

test("selected long-list pages use one collection composition without duplicated navigation", async () => {
  const paths = [
    "src/app/(public)/board-games/page.tsx",
    "src/app/(admin)/admin/users/page.tsx",
    "src/app/(admin)/admin/board-games/page.tsx",
    "src/app/(admin)/admin/memberships/page.tsx",
    "src/app/(admin)/admin/officers/page.tsx",
    "src/app/(admin)/admin/board-games/borrowings/page.tsx",
    "src/app/(admin)/admin/events/page.tsx",
  ];
  for (const path of paths) {
    const content = await source(path);
    assert.equal((content.match(/<PaginatedCollection\b/g) ?? []).length, 1, path);
    const summaryInToolbar = ["/admin/board-games/page.tsx", "/admin/memberships/page.tsx", "/admin/board-games/borrowings/page.tsx"]
      .some(suffix => path.endsWith(suffix));
    assert.equal((content.match(/<PaginationSummary\b/g) ?? []).length, summaryInToolbar ? 1 : 0, path);
    if (summaryInToolbar) {
      assert.match(content, /<PaginatedCollection\b[^>]*summary=\{null\}/);
      assert.match(content, /summary=\{<PaginationSummary\b/);
    }
    assert.equal((content.match(/<Pagination\b/g) ?? []).length, 0, path);
  }
});
