import { expect, test } from "@playwright/test";

test.describe("public pages without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("rankings expose native navigation and search in the document", async ({ page, viewport }) => {
    await page.goto("/rankings");
    await expect(page.getByRole("heading", { name: "排行榜", exact: true })).toBeVisible();

    if (viewport && viewport.width < 768) {
      await page.getByLabel("導覽選單", { exact: true }).click();
      const navigation = page.getByRole("navigation", { name: "主要導覽" });
      await expect(navigation).toBeVisible();
      await expect(navigation.getByRole("link", { name: "排行榜" })).toHaveAttribute("aria-current", "page");
      await navigation.getByRole("link", { name: "公告" }).click();
      await expect(page).toHaveURL(/\/announcements$/);
      await page.goBack();
    }

    await page.getByRole("link", { name: "完整排行，桌遊" }).click();
    const search = page.getByRole("searchbox", { name: "搜尋桌遊名稱" });
    await expect(search).toBeVisible();
    await search.fill("隔離查無此桌遊");
    await search.press("Enter");
    await expect(page.getByText("找不到符合搜尋條件的桌遊")).toBeVisible();
    expect(new URL(page.url()).searchParams.get("q")).toBe("隔離查無此桌遊");
  });
});

test("changing the ranking keeps the toolbar in place while the next result waits", async ({ page }) => {
  let releaseResponse: () => void = () => {};
  const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
  await page.route((url) => url.pathname === "/rankings" && url.searchParams.get("ranking") === "rating", async (route) => {
    await responseGate;
    await route.continue();
  });

  try {
    await page.goto("/rankings");
    const navigation = page.getByRole("navigation", { name: "桌遊排行榜類型" });
    const ratingLink = navigation.getByRole("link", { name: "評分" });
    const before = await navigation.boundingBox();
    const ratingResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === "/rankings" && url.searchParams.get("ranking") === "rating";
    });
    await ratingLink.click();
    await expect(ratingLink.getByRole("status")).toHaveText("載入排行中");
    await expect(navigation.getByRole("link", { name: "綜合" })).toHaveAttribute("aria-current", "page");
    expect(await navigation.boundingBox()).toEqual(before);

    releaseResponse();
    const response = await ratingResponse;
    expect(response.ok()).toBeTruthy();
    await page.waitForURL((url) => url.pathname === "/rankings" && url.searchParams.get("ranking") === "rating", { waitUntil: "commit" });
    await expect(ratingLink).toHaveAttribute("aria-current", "page");
    await expect(ratingLink.getByRole("status")).toBeEmpty();
  } finally {
    releaseResponse();
  }
});

test("calendar cancels an outdated month and retries the month still selected", async ({ page }) => {
  const requests: string[] = [];
  const aborted: string[] = [];
  let releaseOutdated: () => void = () => {};
  const outdatedGate = new Promise<void>((resolve) => { releaseOutdated = resolve; });
  page.on("requestfailed", (request) => {
    if (new URL(request.url()).pathname === "/api/events") aborted.push(request.url());
  });
  await page.route((url) => url.pathname === "/api/events" && url.searchParams.has("from"), async (route) => {
    requests.push(route.request().url());
    const requestNumber = requests.length;
    if (requestNumber === 1) await outdatedGate;
    if (requestNumber === 2) {
      await route.fulfill({ status: 503, json: { message: "隔離測試暫時錯誤" } });
      return;
    }
    await route.fulfill({ json: { data: [] } });
  });

  try {
    await page.goto("/schedule");
    const grid = page.getByRole("grid");
    const nextMonth = page.getByRole("button", { name: "下一個月" });
    await expect(grid).toHaveAttribute("aria-busy", "false");
    await page.getByRole("button", { name: "列表", exact: true }).click();
    await page.getByRole("button", { name: "月曆", exact: true }).click();
    expect(requests).toHaveLength(0);
    await nextMonth.click();
    await expect.poll(() => requests.length).toBe(1);
    await expect(grid).toHaveAttribute("aria-busy", "true");
    await nextMonth.click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toHaveText(/活動載入失敗/);
    const selectedMonth = await grid.getAttribute("aria-label");
    expect(requests[1]).not.toBe(requests[0]);
    await expect.poll(() => aborted.includes(requests[0])).toBe(true);
    releaseOutdated();

    await page.getByRole("button", { name: "重新載入" }).click();
    await expect(grid).toHaveAttribute("aria-busy", "false");
    await expect(grid).toHaveAttribute("aria-label", selectedMonth ?? "");
    await expect(alert).toBeHidden();
    await expect(page.getByText("當日無活動", { exact: true })).toBeVisible();
    expect(requests[2]).toBe(requests[1]);
    const previousMonth = page.getByRole("button", { name: "上一個月" });
    await previousMonth.click();
    await expect(grid).toHaveAttribute("aria-busy", "false");
    expect(requests).toHaveLength(4);
    await nextMonth.click();
    await expect(grid).toHaveAttribute("aria-label", selectedMonth ?? "");
    await expect(grid).toHaveAttribute("aria-busy", "false");
    expect(requests).toHaveLength(4);
  } finally {
    releaseOutdated();
  }
});
