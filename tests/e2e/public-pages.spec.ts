import { expect, test, type Page } from "@playwright/test";

async function assertNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
}

test("homepage renders accessible shell without horizontal overflow", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle(/臺科大桌上遊戲研究社/);
  await expect(page.locator("body")).toBeVisible();
  await assertNoHorizontalOverflow(page);
  if (["mobile-390", "desktop-1280"].includes(test.info().project.name)) await page.screenshot({ path: `artifacts/home-${test.info().project.name}.png`, fullPage: true });
});

test("homepage upcoming event row opens styled shared preview when data is available", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const rows = page.locator("#upcoming-events button");
  if (await rows.count() === 0) return;
  const row = rows.first();
  await expect.poll(() => row.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps$"))), { timeout: 20_000 }).toBe(true);
  if (await page.evaluate(() => matchMedia("(hover: hover)").matches)) {
    const resting = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
    await row.hover();
    await expect(row).not.toHaveCSS("background-color", resting);
    await expect(row).toHaveCSS("text-decoration-line", "none");
    await expect(row.locator("span.font-semibold").first()).toHaveCSS("text-decoration-line", "none");
  }
  await row.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".event-calendar-event-details-title")).toBeVisible();
  await expect(dialog.locator(".event-calendar-event-date-line")).toHaveCSS("display", "flex");
  await expect(dialog.locator(".event-calendar-event-meta-icon").first()).toHaveCSS("flex-shrink", "0");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("calendar summary follows two event previews without creating another control", async ({ page }) => {
  let date = "";
  await page.route("**/api/events?*", async (route) => {
    const from = new URL(route.request().url()).searchParams.get("from");
    if (!from) return route.fallback();
    date = new Date(Date.parse(from) + (14 * 24 + 8) * 3_600_000).toISOString().slice(0, 10);
    await route.fulfill({ json: { data: ["桌遊初體驗 Board Game Night", "Dice & Tea", "桌遊交流"].map((name, index) => ({
      id: `calendar-layout-${index}`, name, description: null, description_format: "plain_text", rich_description: null,
      start_time: `${date}T0${index + 2}:00:00Z`, end_time: `${date}T0${index + 3}:00:00Z`, is_cancelled: false, calendar_color: null,
    })) } });
  });
  await page.goto("/schedule", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "下一個月" }).click();
  await expect.poll(() => date).not.toBe("");
  const cell = page.locator(`button[data-date="${date}"]`);
  await expect(cell).toHaveAccessibleName(/3 個活動/);
  await expect(cell.locator('button,a,[tabindex],[role="button"]')).toHaveCount(0);
  const summary = cell.locator(".event-calendar-event-more");
  await expect(summary).toHaveText("+1");
  await expect(summary).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(cell.locator(".event-calendar-month-event-indicator")).toHaveCount(2);
  if (await cell.locator(".event-calendar-event-label").first().isVisible()) {
    const chip = cell.locator(".event-calendar-event-chip").last();
    await expect(chip).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const chipBox = await chip.boundingBox();
    const summaryBox = await summary.boundingBox();
    const gap = await cell.locator(".event-calendar-month-event-list").evaluate((node) => parseFloat(getComputedStyle(node).rowGap));
    expect(chipBox).not.toBeNull();
    expect(summaryBox).not.toBeNull();
    expect(summaryBox!.y - chipBox!.y - chipBox!.height).toBeLessThanOrEqual(gap + 1);
  } else {
    await expect(cell.locator(".event-calendar-month-event-indicator").first()).toBeVisible();
    await expect(cell.locator(".event-calendar-month-event-indicator").last()).toBeVisible();
  }
  await cell.click();
  await expect(page.locator(".event-calendar-selected-day .event-calendar-event-card")).toHaveCount(3);
});

test("public calendar renders and supports month/list controls", async ({ page }) => {
  await page.goto("/schedule", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("grid")).toHaveAttribute("aria-busy", "false");
  await expect(page).toHaveTitle(/行事曆/);
  await expect(page.getByRole("button", { name: "下一個月" })).toBeVisible();
  await expect(page.getByRole("button", { name: "月曆" })).toBeVisible();
  await page.getByRole("button", { name: "列表" }).click();
  await expect(page.locator('[aria-label="活動列表"]')).toBeVisible();
  await page.getByRole("button", { name: "月曆" }).click();
  await expect(page.getByRole("grid")).toBeVisible();
  await assertNoHorizontalOverflow(page);
  if (["mobile-390", "desktop-1280"].includes(test.info().project.name)) await page.screenshot({ path: `artifacts/calendar-${test.info().project.name}.png`, fullPage: true });
});

test("public calendar supports navigation, selected-day details, and dialog escape", async ({ page }) => {
  await page.goto("/schedule", { waitUntil: "domcontentloaded" });
  const grid = page.getByRole("grid");
  await expect(grid).toBeVisible();
  await expect(grid).toHaveAttribute("aria-busy", "false");
  const monthLabel = await grid.getAttribute("aria-label");
  await page.getByRole("button", { name: "下一個月" }).click();
  await expect(grid).not.toHaveAttribute("aria-label", monthLabel ?? "");
  await page.getByRole("button", { name: "上一個月" }).click();
  await expect(grid).toHaveAttribute("aria-label", monthLabel ?? "");
  await page.getByRole("button", { name: "今天" }).click();
  const eventButtons = page.getByRole("button", { name: /查看詳情$/ });
  if (await eventButtons.count()) {
    await eventButtons.first().focus();
    await expect(eventButtons.first()).toBeFocused();
    await eventButtons.first().click();
    await expect(page.getByRole("dialog", { name: "活動詳情" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "活動詳情" })).toBeHidden();
  }
});

test("board-game ranking search preserves query parameters", async ({ page }) => {
  await page.goto("/rankings/board-games", { waitUntil: "domcontentloaded" });
  const search = page.getByRole("searchbox", { name: "搜尋桌遊名稱" });
  await search.fill("桌遊");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=%E6%A1%8C%E9%81%8A/);
});

test("public board-game detail keeps the cover frame and established reading order", async ({ page }) => {
  await page.goto("/board-games", { waitUntil: "domcontentloaded" });
  const detailLink = page.locator('main a[href^="/board-games/"]').filter({ hasText: "查看詳情" }).first();
  const href = await detailLink.getAttribute("href");
  expect(href).toMatch(/^\/board-games\/[0-9a-f-]{36}/);
  await detailLink.click();
  await expect(page).toHaveURL(/\/board-games\/[0-9a-f-]{36}/);

  const title = page.getByRole("main").getByRole("heading", { level: 1 });
  const name = await title.innerText();
  const cover = page.getByRole("main").getByRole("img", { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:尚無圖片)?$`) });
  await expect(cover).toBeVisible();
  const frame = await cover.locator("..").boundingBox();
  const heading = await title.boundingBox();
  if (!frame || !heading) throw new Error("Missing cover or heading geometry");
  expect(frame.width / frame.height).toBeCloseTo(4 / 3, 1);
  if (page.viewportSize()!.width >= 1024) {
    expect(heading.x).toBeGreaterThan(frame.x + frame.width);
  } else {
    expect(heading.y).toBeGreaterThan(frame.y + frame.height);
  }
  await expect(page.getByRole("heading", { name: "桌遊介紹" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "評分與評論" })).toBeVisible();
  await assertNoHorizontalOverflow(page);
});

test("ranking routes render public navigation", async ({ page }) => {
  for (const path of ["/rankings", "/rankings/board-games", "/rankings/reviews", "/rankings/contributors"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).toBeVisible();
    await assertNoHorizontalOverflow(page);
    if (path === "/rankings" && ["mobile-390", "desktop-1280"].includes(test.info().project.name)) await page.screenshot({ path: `artifacts/rankings-${test.info().project.name}.png`, fullPage: true });
  }
});
