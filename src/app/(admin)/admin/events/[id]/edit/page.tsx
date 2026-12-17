import { notFound } from "next/navigation";
import { withServerErrorReference } from "@/libs/observability/server-render";
import { HeadingSection } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { EventEditForm } from "@/components/(admin)/admin/events/EventEditForm";
import { EventPreviewTrigger } from "@/components/(admin)/admin/events/EventPreviewTrigger";
import { eventsService } from "@/services/events/events.service";
import { buildAdminReturnHref, getAdminReturnPath } from "@/utils/admin-return";
import { type QueryParamValue } from "@/libs/query-params";

async function EventEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ returnTo?: QueryParamValue }> }) {
  const [{ id }, rawQuery] = await Promise.all([params, searchParams]);
  const returnTo = getAdminReturnPath(rawQuery.returnTo, "/admin/events");
  const fromCalendar = new URLSearchParams(returnTo.split("?")[1]).get("view") === "calendar";
  const event = await eventsService.getEventById(id);
  if (!event) notFound();
  const overviewHref = buildAdminReturnHref(`/admin/events/${event.id}`, returnTo, "/admin/events");
  return <>
    <HeadingSection breadcrumb={<AdminBreadcrumbs items={[{ href: "/admin", label: "管理總覽" }, { href: fromCalendar ? "/admin/events" : returnTo, label: "活動管理" }, { href: overviewHref, label: event.name }, { label: "編輯活動" }]} />} title="編輯活動" actions={<EventPreviewTrigger />} />
    <section className="min-w-0 px-4 pb-6 sm:px-6 lg:px-8"><EventEditForm event={event} overviewHref={overviewHref} /></section>
  </>;
}

export default withServerErrorReference(EventEditPage, "/admin/events/[id]/edit");
