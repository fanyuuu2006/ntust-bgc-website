import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const readSource = (path) => readFile(new URL(path, root), "utf8");

test("shared filter disclosure uses an out-of-flow native popover", async () => {
  const [filter, overlay, css] = await Promise.all([
    readSource("src/components/query/QueryFilterDisclosure.tsx"),
    readSource("src/components/ui/AnchoredPopover.tsx"),
    readSource("src/components/ui/AnchoredPopover.module.css"),
  ]);
  assert.match(filter, /<AnchoredPopover/);
  assert.match(filter, /ListFilter[^\n]*aria-hidden="true"/);
  assert.match(overlay, /popoverTarget=\{id\}/);
  assert.match(overlay, /popover="auto"/);
  assert.match(css, /position: fixed/);
  assert.match(css, /position-try-fallbacks: flip-inline, flip-block/);
  assert.match(css, /max-block-size: calc\(100dvh/);
  assert.doesNotMatch(filter, /useRouter|fetch\(/);
});

test("authenticated Borrowings and Memberships share the controlled disclosure without changing GET query fields", async () => {
  const [borrowings, memberships] = await Promise.all([
    readSource("src/app/(authenticated)/borrowings/page.tsx"),
    readSource("src/components/(authenticated)/memberships/MembershipRecordsToolbar.tsx"),
  ]);

  for (const source of [borrowings, memberships]) {
    assert.match(source, /QueryFilterDisclosure/);
    assert.match(source, /QueryFilterForm/);
    assert.doesNotMatch(source, /<details|<summary/);
    assert.equal((source.match(/<form/g) ?? []).length, 1);
    assert.match(source, /PreservedQueryFields/);
  }

  assert.match(borrowings, /name="status"/);
  assert.match(memberships, /name="type"/);
  assert.match(memberships, /name="status"/);
});

test("multi-filter Admin toolbars use the shared controlled disclosure and preserve URL navigation inputs", async () => {
  const routes = [
    {
      path: "src/components/(admin)/admin/memberships/MembershipFilterBar.tsx",
      fields: ['name="academic_year_id"', 'name="status"'],
    },
    {
      path: "src/components/(admin)/admin/memberships/RegisterKeyFilterBar.tsx",
      fields: ['name="academic_year_id"', 'name="status"'],
    },
    {
      path: "src/components/(admin)/admin/board-games/BoardGameSearchForm.tsx",
      fields: ['name="status"', 'name="category"', 'name="location"'],
    },
    {
      path: "src/components/(admin)/admin/reviews/AdminReviewFilters.tsx",
      fields: ['name="rating"', 'name="sort"'],
    },
  ];

  for (const route of routes) {
    const source = await readSource(route.path);
    assert.match(source, /QueryFilterDisclosure/);
    assert.match(source, /QueryFilterForm/);
    assert.equal((source.match(/<form/g) ?? []).length, 1);
    assert.match(source, /PreservedQueryFields/);
    assert.doesNotMatch(source, /preventDefault|useRouter|fetch\(|@\/repositories/);
    for (const field of route.fields) assert.ok(source.includes(field));
  }
});

test("filter utility surfaces use compact mobile spacing without shrinking readable controls", async () => {
  const [shared, publicForm, publicDisclosure, borrowings, memberships] =
    await Promise.all([
      readSource("src/components/ui/AnchoredPopover.tsx"),
      readSource("src/components/(public)/board-games/BoardGameSearchForm.tsx"),
      readSource("src/components/(public)/board-games/BoardGameFilterDisclosure.tsx"),
      readSource("src/app/(authenticated)/borrowings/page.tsx"),
      readSource(
        "src/components/(authenticated)/memberships/MembershipRecordsToolbar.tsx",
      ),
    ]);

  assert.match(shared, /p-3/);
  assert.doesNotMatch(shared, /gap-4|p-4/);

  assert.match(publicForm, /className="space-y-2"/);
  assert.match(publicForm, /items-start gap-2/);
  assert.match(publicDisclosure, /grid-cols-2/);
  assert.match(publicDisclosure, /sm:grid-cols-1/);
  assert.match(publicDisclosure, /min-h-8/);
  assert.match(publicDisclosure, /text-sm/);

  for (const source of [borrowings, memberships]) {
    assert.match(source, /<div className="space-y-2"/);
  }

  for (const source of [shared, publicForm, publicDisclosure, borrowings, memberships]) {
    assert.doesNotMatch(source, /overflow-x-hidden/);
  }
  assert.doesNotMatch(publicDisclosure, /max-h-|overflow-y-auto|text-xs[^\n]*option/);
});

test("multi-filter Admin toolbars keep a visible submit in the shared responsive search row", async () => {
  const [toolbar, ...sources] = await Promise.all([
    readSource("src/components/(admin)/admin/AdminToolbar.tsx"),
    readSource("src/components/(admin)/admin/memberships/MembershipFilterBar.tsx"),
    readSource("src/components/(admin)/admin/memberships/RegisterKeyFilterBar.tsx"),
    readSource("src/components/(admin)/admin/board-games/BoardGameSearchForm.tsx"),
    readSource("src/components/(admin)/admin/reviews/AdminReviewFilters.tsx"),
  ]);

  assert.match(toolbar, /grid-cols-\[minmax\(0,1fr\)_auto\]/);
  for (const source of sources) {
    const searchForm = source.match(/<form\b[^>]*className=\{(?:adminSearchRowClassName|`\$\{adminSearchRowClassName\}[^`]*`)\}[^>]*>[\s\S]+?<\/form>/)?.[0];
    assert.ok(searchForm, "the search input and submit belong to the shared row");
    assert.match(searchForm, /method="GET"/);
    assert.match(searchForm, /<ClearableSearchInput\b/);
    assert.match(searchForm, /<Button type="submit" variant="primary"[^>]*>搜尋<\/Button>/);
    assert.doesNotMatch(searchForm, /className="[^"]*\bhidden\b/);
    assert.doesNotMatch(source, /hidden[^\n]*sm:inline-flex/);
    assert.doesNotMatch(source, /className="contents/);
    assert.doesNotMatch(source, /overflow-x-hidden|text-xs/);
  }
});

test("disclosed Admin fields keep visible feature-owned labels", async () => {
  const [memberships, registerKeys, boardGames] = await Promise.all([
    readSource("src/components/(admin)/admin/memberships/MembershipFilterBar.tsx"),
    readSource("src/components/(admin)/admin/memberships/RegisterKeyFilterBar.tsx"),
    readSource("src/components/(admin)/admin/board-games/BoardGameSearchForm.tsx"),
  ]);

  assert.match(memberships, /<FilterSelect[\s\S]*?label="學年度"/);
  assert.match(memberships, /<FilterSelect[\s\S]*?label="狀態"/);
  assert.match(registerKeys, /<label[^>]*>[\s\S]*?學年度[\s\S]*?<Select[\s\S]*?name="academic_year_id"/);
  assert.match(registerKeys, /<label[^>]*>[\s\S]*?狀態[\s\S]*?<Select[\s\S]*?name="status"/);
  assert.match(boardGames, /<FilterSelect[\s\S]*?label="狀態"/);
  assert.match(boardGames, /<FilterSelect[\s\S]*?label="分類"/);
  assert.match(boardGames, /<FilterSelect[\s\S]*?label="位置"/);
});

test("single high-frequency Admin filters intentionally remain directly available", async () => {
  const routes = [
    ["src/app/(admin)/admin/officers/page.tsx", 'queryKey="academicYearId"'],
    ["src/components/(admin)/admin/borrowings/AdminBorrowingFilters.tsx", 'aria-label="借用狀態"'],
    ["src/app/(admin)/admin/events/page.tsx", 'queryKey="status"'],
    ["src/app/(admin)/admin/announcements/page.tsx", 'queryKey="status"'],
  ];

  for (const [path, field] of routes) {
    const source = await readSource(path);
    assert.ok(source.includes(field));
    assert.doesNotMatch(source, /QueryFilterDisclosure/);
  }
});

test("Public Board Games uses the shared popover and retains feature-owned query fields", async () => {
  const [form, disclosure] = await Promise.all([
    readSource("src/components/(public)/board-games/BoardGameSearchForm.tsx"),
    readSource("src/components/(public)/board-games/BoardGameFilterDisclosure.tsx"),
  ]);

  assert.match(form, /<form[\s\S]*?method="GET"[\s\S]*?<\/form>[\s\S]*?<BoardGameFilterDisclosure/);
  assert.match(disclosure, /<QueryFilterForm/);
  assert.match(disclosure, /<QueryFilterDisclosure/);
  assert.match(disclosure, /preserveDraft/);
  for (const name of ["status", "category", "location"]) {
    assert.match(disclosure, new RegExp(`name=\\{name\\}[\\s\\S]*?value=\\{option\\.value\\}`));
    assert.ok(form.includes(`${name}Options=`) || disclosure.includes(`name="${name}"`));
  }
  assert.doesNotMatch(disclosure, /useSearchParams|useRouter|fetch\(|@\/services|@\/repositories/);
});

test("filter convergence does not move result data fetching to the client", async () => {
  const serverResults = await Promise.all([
    readSource("src/app/(public)/board-games/page.tsx"),
    readSource("src/components/(authenticated)/borrowings/BorrowingsResults.tsx"),
    readSource("src/components/(authenticated)/memberships/MembershipRecordsResults.tsx"),
    readSource("src/app/(admin)/admin/memberships/page.tsx"),
    readSource("src/app/(admin)/admin/memberships/register-keys/page.tsx"),
    readSource("src/app/(admin)/admin/board-games/page.tsx"),
  ]);

  for (const source of serverResults) {
    assert.doesNotMatch(source, /"use client"|useEffect|fetch\(/);
  }
});
