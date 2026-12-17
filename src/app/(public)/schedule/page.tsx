import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import { PublicEventCalendar } from "@/components/(public)/PublicEventCalendar";
import { createPublicMetadata } from "@/libs/seo";
import { getTaiwanHolidays } from "@/components/calendar/calendar-holidays";
import { formatTaipeiDateTimeLocal } from "@/utils/date";
import { loadInitialCalendar } from "@/components/calendar/load-initial-calendar";
import { eventsService } from "@/services/events/events.service";

export const metadata: Metadata = createPublicMetadata({
  title: "行事曆",
  description: "查看社團活動與近期行程。",
  canonical: "/schedule",
});

export default async function SchedulePage() {
  const initialCalendarDate = formatTaipeiDateTimeLocal(new Date()).slice(0, 10);
  const initialEvents = await loadInitialCalendar(initialCalendarDate, eventsService.getPublicEvents);
  const holidays = [...getTaiwanHolidays(2026), ...getTaiwanHolidays(2027)];
  return (
    <section>
      <div className="container py-8">
        <PageHeader
          breadcrumb={
            <Breadcrumbs
              items={[{ href: "/", label: "首頁" }, { label: "行事曆" }]}
            />
          }
          title="行事曆"
          description="查看社團活動與近期行程。"
        />
        <div className="mt-4 min-w-0">
          <PublicEventCalendar holidays={holidays} initialCalendarDate={initialCalendarDate} initialEvents={initialEvents} />
        </div>
      </div>
    </section>
  );
}
