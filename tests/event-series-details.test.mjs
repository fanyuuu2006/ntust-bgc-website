import assert from "node:assert/strict";
import test from "node:test";
import { load } from "./helpers/load-app-module.mjs";

const summary = load("src/utils/recurrence-summary.ts");

test("recurrence summary formats daily, weekly, monthly and ending rules", () => {
  assert.equal(summary.formatRecurrenceSummary({ frequency: "daily", interval: 1, count: 3 }), "每天");
  assert.equal(summary.formatRecurrenceSummary({ frequency: "weekly", interval: 1, byWeekday: [3], until: "2026-12-01" }), "每週三");
  assert.equal(summary.formatRecurrenceSummary({ frequency: "weekly", interval: 2, byWeekday: [2, 4], count: 4 }), "每隔2週週二、週四");
  assert.equal(summary.formatRecurrenceSummary({ frequency: "monthly", interval: 1, byWeekday: [15], count: 2 }), "每月 15");
  assert.equal(summary.formatRecurrenceEnding({ frequency: "daily", interval: 1, count: 3 }), "共 3 場");
  assert.equal(summary.formatRecurrenceEnding({ frequency: "daily", interval: 1, until: "2026-12-01" }), "至 2026-12-01");
});
