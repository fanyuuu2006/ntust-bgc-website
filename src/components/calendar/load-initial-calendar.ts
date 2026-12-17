import "server-only";
import { reportUnexpectedError } from "@/libs/observability/report";
import { getPocCalendarViewRange } from "./calendar-utils";
import { toCalendarEvent, type CalendarApiEvent } from "./calendar-events";

export async function loadInitialCalendar(
  date: string,
  load: (range: { from: string; to: string }) => Promise<CalendarApiEvent[]>,
) {
  try {
    const range = getPocCalendarViewRange(`${date.slice(0, 7)}-01`);
    return (await load(range)).map(toCalendarEvent);
  } catch (error) {
    reportUnexpectedError(error, { context: "calendar-initial-load" });
    return null;
  }
}
