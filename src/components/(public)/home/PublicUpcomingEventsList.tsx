"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Modal } from "@/components/Modal";
import { EventDetailsContent } from "@/components/calendar/EventDetailsContent";
import { formatPocTimeRange, type PocCalendarEvent } from "@/components/calendar/calendar-utils";
import "@/components/calendar/calendar.css";

export type UpcomingEventPreview = {
  id: string;
  name: string;
  description: string | null;
  description_format: "plain_text" | "rich_text_v1";
  rich_description: unknown;
  start_time: string;
  end_time: string | null;
  is_cancelled: boolean;
  calendar_color: string | null;
};

export function PublicUpcomingEventsList({ events }: { events: UpcomingEventPreview[] }) {
  const [selected, setSelected] = useState<UpcomingEventPreview | null>(null);
  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-(--border-muted) bg-(--surface-default)">
        {events.length ? (
          <ul className="divide-y divide-(--border-muted)">
            {events.map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-(--interactive-surface-hover) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--focus-ring) sm:px-4"
                  onClick={() => setSelected(event)}
                >
                  <time dateTime={event.start_time} className="min-w-10 shrink-0 text-center text-sm font-semibold tabular-nums text-(--interactive-primary)">
                    {new Date(event.start_time).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric", timeZone: "Asia/Taipei" })}
                  </time>
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word font-semibold text-(--text-primary)">{event.name}</span>
                    <span className="mt-0.5 block text-sm text-(--text-muted)">
                      {formatPocTimeRange(toCalendarEvent(event), { startDateShown: true })}
                      {event.is_cancelled ? <span className="font-medium text-(--status-danger)"> · 已取消</span> : null}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-(--text-muted)" />
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="p-4 text-sm text-(--text-muted)">目前沒有近期活動。</p>}
      </div>
      <Modal open={selected !== null} onClose={() => setSelected(null)} title="活動詳情" size="md">
        {selected ? <EventDetailsContent event={toCalendarEvent(selected)} /> : null}
      </Modal>
    </>
  );
}

function toCalendarEvent(event: UpcomingEventPreview): PocCalendarEvent {
  return { id: event.id, title: event.name, description: event.description ?? undefined, descriptionFormat: event.description_format, richDescription: event.rich_description, start: event.start_time, end: event.end_time ?? undefined, cancelled: event.is_cancelled, calendarColor: event.calendar_color };
}
