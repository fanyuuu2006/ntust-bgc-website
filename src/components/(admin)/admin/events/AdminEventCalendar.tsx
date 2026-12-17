"use client";

import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { EventCalendar } from "@/components/calendar/EventCalendar";
import type { PocCalendarEvent } from "@/components/calendar/calendar-utils";
import type { CalendarHoliday } from "@/components/calendar/calendar-holidays";
import { buildAdminReturnHref } from "@/utils/admin-return";
import { useCalendarMonth } from "@/components/calendar/use-calendar-month";

export function AdminEventCalendar({ holidays, calendarHref, initialCalendarDate, initialEvents, today }: {
  holidays: CalendarHoliday[];
  calendarHref: string;
  initialCalendarDate: string;
  initialEvents: PocCalendarEvent[] | null;
  today: string;
}) {
  const router = useRouter();
  const calendar = useCalendarMonth("/api/admin/events", initialCalendarDate, initialEvents);
  return (
    <EventCalendar
      events={calendar.events}
      dataStatus={calendar.status}
      hasSnapshot={calendar.hasSnapshot}
      onRetry={calendar.refresh}
      retryLabel="重試"
      holidays={holidays}
      initialCalendarDate={initialCalendarDate}
      today={today}
      onQuickCreate={(date) => router.push(`${calendarHref}&date=${encodeURIComponent(date)}`, { scroll: false })}
      onMonthChange={calendar.changeMonth}
      renderEventActions={(event, selectedDate) => {
        const eventPath = `/admin/events/${event.id}`;
        const returnTo = `${calendarHref}&selectedDate=${encodeURIComponent(selectedDate)}`;
        return (
          <>
            <ButtonLink size="sm" variant="primary" href={buildAdminReturnHref(eventPath, returnTo, "/admin/events")}>查看</ButtonLink>
            <ButtonLink size="sm" variant="outline" href={buildAdminReturnHref(`${eventPath}/edit`, returnTo, "/admin/events")}>編輯</ButtonLink>
            <ButtonLink size="sm" variant="outline" href={buildAdminReturnHref(`${eventPath}/attendances`, returnTo, "/admin/events")}>簽到管理</ButtonLink>
          </>
        );
      }}
    />
  );
}
