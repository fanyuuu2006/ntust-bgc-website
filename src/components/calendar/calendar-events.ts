import type { PocCalendarEvent } from "./calendar-utils";

export type CalendarApiEvent = {
  id: string;
  name: string;
  description: string | null;
  description_format: "plain_text" | "rich_text_v1";
  rich_description: unknown;
  start_time: string;
  end_time: string | null;
  calendar_color: string | null;
} & ({ is_cancelled: boolean } | {
  cancelled_at: string | null;
  publication_status: "draft" | "published";
});

export function toCalendarEvent(event: CalendarApiEvent): PocCalendarEvent {
  const cancelled = "is_cancelled" in event ? event.is_cancelled : Boolean(event.cancelled_at);
  const publicationStatus = "publication_status" in event ? event.publication_status : undefined;
  return {
    id: event.id,
    title: event.name,
    description: event.description ?? undefined,
    descriptionFormat: event.description_format,
    richDescription: event.rich_description,
    start: event.start_time,
    end: event.end_time ?? undefined,
    cancelled,
    publicationStatus,
    calendarColor: event.calendar_color,
    color: cancelled ? "red" : publicationStatus === "draft" ? "orange" : "blue",
  };
}
