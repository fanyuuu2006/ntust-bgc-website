import { addDaysToDateOnly, formatTaipeiDateTimeLocal, getTaipeiDateOnlyInstantRange } from "@/utils/date";

export type PocCalendarEvent = {
  id: string;
  title: string;
  start: string;
  end?: string;
  cancelled?: boolean;
  publicationStatus?: "draft" | "published";
  color?: "blue" | "violet" | "green" | "orange" | "red" | "cyan" | "black";
  calendarColor?: string | null;
  description?: string;
  checkInOpensAt?: string;
  checkInClosesAt?: string;
  descriptionFormat?: "plain_text" | "rich_text_v1";
  richDescription?: unknown;
};

export function getEventsForDate(events: PocCalendarEvent[], date: string) {
  const { from, to } = getCalendarInstantRange(date, date);
  const dayStart = new Date(from);
  const dayEnd = new Date(to);

  return events.filter((event) => {
    const start = new Date(event.start);
    const end = event.end ? new Date(event.end) : new Date(start.getTime() + 1);
    return start < dayEnd && end > dayStart;
  });
}

/** 依目前月份篩選並以開始時間排序，供 List View 與未來 API Adapter 共用。 */
export function getEventsForMonth(events: PocCalendarEvent[], month: string) {
  const { from, to } = getPocMonthRange(month);
  const monthStart = new Date(from);
  const nextMonthStart = new Date(to);
  return events
    .filter((event) => {
      const start = new Date(event.start);
      const end = event.end ? new Date(event.end) : new Date(start.getTime() + 1);
      return start < nextMonthStart && end > monthStart;
    })
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

/** 活動清單已另列開始日期時，跨日區間仍保留結束日期。 */
export function formatPocTimeRange(event: PocCalendarEvent, { startDateShown = false } = {}) {
  const [startDate, start] = formatTaipeiDateTimeLocal(new Date(event.start)).split("T");
  const [endDate, end] = event.end ? formatTaipeiDateTimeLocal(new Date(event.end)).split("T") : [];
  if (endDate && endDate !== startDate) {
    const firstPart = startDate.slice(0, 4) === endDate.slice(0, 4) ? 5 : 0;
    const startLabel = startDateShown ? start : `${startDate.slice(firstPart).replaceAll("-", "/")} ${start}`;
    return `${startLabel} → ${endDate.slice(firstPart).replaceAll("-", "/")} ${end}`;
  }
  return end ? `${start}\u2013${end}` : start;
}

const WEEKDAYS = ["\u9031\u65e5", "\u9031\u4e00", "\u9031\u4e8c", "\u9031\u4e09", "\u9031\u56db", "\u9031\u4e94", "\u9031\u516d"] as const;

export function formatPocSelectedDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${month} \u6708 ${day} \u65e5\u30fb${weekday}`;
}

export function formatPocDateInput(date: Date) {
  return formatTaipeiDateTimeLocal(date).slice(0, 10);
}

export function addPocMonths(month: string, offset: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-01";
}

export function getPocMonthRange(month: string) {
  const normalized = `${month.slice(0, 7)}-01`;
  const next = addPocMonths(normalized, 1);
  return getCalendarInstantRange(normalized, addDaysToDateOnly(next, -1));
}

/** API 查詢範圍與月曆實際渲染的完整週區間一致，包含前後月份的可見日期。 */
export function getPocCalendarViewRange(month: string) {
  const days = getPocMonthDays(month);
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  if (!first || !last) return getPocMonthRange(month);
  return getCalendarInstantRange(first, last);
}

function getCalendarInstantRange(first: string, last: string) {
  const { startInclusive: from, endExclusive: to } = getTaipeiDateOnlyInstantRange(first, last);
  return { from, to };
}

export function getPocMonthDays(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const startOffset = first.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const total = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  return Array.from({ length: total }, (_, index) => {
    const date = new Date(Date.UTC(year, monthNumber - 1, index - startOffset + 1));
    const dateString = date.toISOString().slice(0, 10);
    return { date: dateString, day: date.getUTCDate(), outsideMonth: date.getUTCMonth() !== monthNumber - 1 };
  });
}

export function isPocSunday(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 0;
}

export function isPocSaturday(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 6;
}
