import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const calendarSource = fs.readFileSync(
  "src/components/calendar/EventCalendar.tsx",
  "utf8",
);
const adminCalendarSource = fs.readFileSync(
  "src/components/(admin)/admin/events/AdminEventCalendar.tsx",
  "utf8",
);
const pageSource = fs.readFileSync(
  "src/app/(admin)/admin/events/page.tsx",
  "utf8",
);

test("admin calendar exposes selected-day quick create through the existing create route", () => {
  assert.match(calendarSource, /onQuickCreate\?: \(date: string\) => void/);
  assert.match(calendarSource, /onQuickCreate\(selectedDate\)/);
  assert.match(calendarSource, /onQuickCreate\s*\?\s*<Button[^>]+variant="outline"/);
  assert.match(
    adminCalendarSource,
    /\$\{calendarHref\}&date=\$\{encodeURIComponent\(date\)\}/,
  );
  assert.match(pageSource, /date\?: QueryParamValue/);
  assert.match(pageSource, /initialDate=\{initialDate\}/);
});

test("invalid quick-create dates do not become form initialization values", () => {
  assert.match(
    pageSource,
    /isValidDateOnly\(params.date\)/,
  );
  assert.match(pageSource, /params.date : undefined/);
});
