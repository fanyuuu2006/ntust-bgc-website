import { notFound } from "next/navigation";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { EventDetailHeader } from "@/components/(admin)/admin/events/EventDetailHeader";
import { EventOverview } from "@/components/(admin)/admin/events/EventOverview";
import { ButtonLink } from "@/components/ui/Button";
import { eventsService } from "@/services/events/events.service";
import { buildAdminReturnHref, getAdminReturnPath } from "@/utils/admin-return";
import { type QueryParamValue } from "@/libs/query-params";
import { eventSeriesService } from "@/services/events/event-series.service";
import { EventSeriesOccurrences } from "@/components/(admin)/admin/events/EventSeriesOccurrences";

async function AdminEventDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ returnTo?: QueryParamValue }> }) {
  const [{ id }, rawQuery] = await Promise.all([params, searchParams]);
  const returnTo = getAdminReturnPath(rawQuery.returnTo, "/admin/events");
  const event = await eventsService.getEventById(id);
  if (!event) notFound();
  const series = event.series_id ? await eventSeriesService.getById(event.series_id) : null;
  return <>
    <EventDetailHeader event={event} returnTo={returnTo} active="overview" actions={<ButtonLink href={buildAdminReturnHref(`/admin/events/${event.id}/edit`, returnTo, "/admin/events")}>編輯活動</ButtonLink>} />
    <section className="space-y-4 px-4 pb-6 sm:px-6 lg:px-8">{series ? <EventSeriesOccurrences series={series.series} occurrences={series.occurrences} returnTo={returnTo} /> : null}<EventOverview event={event} /></section>
  </>;
}

export default withServerErrorReference(AdminEventDetailPage, "/admin/events/[id]");
