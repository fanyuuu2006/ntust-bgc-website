"use client";

import { EventCalendar } from "@/components/calendar/EventCalendar";
import type { CalendarHoliday } from "@/components/calendar/calendar-holidays";
import type { PocCalendarEvent } from "@/components/calendar/calendar-utils";
import { useCalendarMonth } from "@/components/calendar/use-calendar-month";

export function PublicEventCalendar({ holidays, initialCalendarDate, initialEvents }: {
  holidays: CalendarHoliday[];
  initialCalendarDate: string;
  initialEvents: PocCalendarEvent[] | null;
}) {
  const calendar = useCalendarMonth("/api/events", initialCalendarDate, initialEvents);
  return (
    <EventCalendar
      holidays={holidays}
      initialCalendarDate={initialCalendarDate}
      events={calendar.events}
      dataStatus={calendar.status}
      hasSnapshot={calendar.hasSnapshot}
      onMonthChange={calendar.changeMonth}
      onRetry={calendar.refresh}
    />
  );
}
