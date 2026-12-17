import { withServerErrorReference } from "@/libs/observability/server-render";
import { buildAdminListHref } from "@/utils/admin-return";
import { HeadingSection } from "@/components/(admin)/admin/HeadingSection";
import { AdminBreadcrumbs } from "@/components/(admin)/admin/AdminBreadcrumbs";
import { AdminToolbar, adminSearchRowClassName } from "@/components/(admin)/admin/AdminToolbar";
import { ClearableSearchInput } from "@/components/query/ClearableSearchInput";
import { ImmediateQuerySelect } from "@/components/query/ImmediateQuerySelect";
import { PreservedQueryFields } from "@/components/query/PreservedQueryFields";
import { EventActions } from "@/components/(admin)/admin/events/EventActions";
import { AdminEventCalendar } from "@/components/(admin)/admin/events/AdminEventCalendar";
import { EventRecords } from "@/components/(admin)/admin/events/EventRecords";
import { PaginatedCollection } from "@/components/Pagination/PaginatedCollection";
import { Button } from "@/components/ui/Button";
import { eventsService } from "@/services/events/events.service";
import {
  normalizePageSizeOption,
  readSingleQueryValue,
  type QueryParamValue,
} from "@/libs/query-params";
import { parsePage } from "@/utils/pagination";
import { formatTaipeiDateTimeLocal, isValidDateOnly } from "@/utils/date";
import Link from "next/link";
import { getTaiwanHolidays } from "@/components/calendar/calendar-holidays";
import { loadInitialCalendar } from "@/components/calendar/load-initial-calendar";
import { eventTemplatesService } from "@/services/events/event-templates.service";
import { getCurrentUser, isAdminByUserId } from "@/libs/auth";
import { redirect } from "next/navigation";
const ORDER_FIELDS = ["name", "start_time", "end_time", "created_at"] as const;
type Status = "upcoming" | "ongoing" | "ended";
async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{
    orderBy?: QueryParamValue;
    orderDirection?: QueryParamValue;
    page?: QueryParamValue;
    pageSize?: QueryParamValue;
    view?: QueryParamValue;
    search?: QueryParamValue;
    status?: QueryParamValue;
    publication_status?: QueryParamValue;
    template?: QueryParamValue;
    duplicate?: QueryParamValue;
    date?: QueryParamValue;
    selectedDate?: QueryParamValue;
  }>;
}) {
  const viewer = await getCurrentUser();
  if (!viewer) redirect("/login");
  if (!viewer.email_verified_at) redirect("/verify-email/pending");
  if (!(await isAdminByUserId(viewer.id))) redirect("/");

  const rawParams = await searchParams;
  const params = {
    orderBy: readSingleQueryValue(rawParams.orderBy),
    orderDirection: readSingleQueryValue(rawParams.orderDirection),
    page: readSingleQueryValue(rawParams.page),
    pageSize: readSingleQueryValue(rawParams.pageSize),
    search: readSingleQueryValue(rawParams.search),
    status: readSingleQueryValue(rawParams.status),
    publicationStatus: readSingleQueryValue(rawParams.publication_status),
    template: readSingleQueryValue(rawParams.template),
    duplicate: readSingleQueryValue(rawParams.duplicate),
    date: readSingleQueryValue(rawParams.date),
  };
  const initialDate = params.date && isValidDateOnly(params.date) ? params.date : undefined;
  const selectedDate = readSingleQueryValue(rawParams.selectedDate);
  const calendarDate = (selectedDate && isValidDateOnly(selectedDate) ? selectedDate : undefined) ?? initialDate;
  const publicationStatus = params.publicationStatus === "draft" || params.publicationStatus === "published"
    ? params.publicationStatus
    : undefined;
  const orderBy = ORDER_FIELDS.includes(
    params.orderBy as (typeof ORDER_FIELDS)[number],
  )
    ? (params.orderBy as (typeof ORDER_FIELDS)[number])
    : "start_time";
  const orderDirection = params.orderDirection === "asc" ? "asc" : "desc";
  const status = (["upcoming", "ongoing", "ended"] as const).includes(
    params.status as Status,
  )
    ? (params.status as Status)
    : undefined;
  const page = parsePage(params.page);
  const pageSize = normalizePageSizeOption(params.pageSize, [10, 20, 50, 100], 20);
  const search = params.search?.trim() || undefined;
  const listQuery = { search, status, publication_status: publicationStatus, orderBy, orderDirection };
  const appliedQuery = { ...listQuery, pageSize };
  const calendarView = readSingleQueryValue(rawParams.view) === "calendar";
  const listHref = buildAdminListHref("/admin/events", {
    ...listQuery,
    orderBy: orderBy !== "start_time" ? orderBy : undefined,
    orderDirection: orderDirection !== "desc" ? orderDirection : undefined,
    pageSize: pageSize !== 20 ? pageSize : undefined,
    page: page > 1 ? page : undefined,
  });
  const calendarHref = buildAdminListHref("/admin/events", { ...appliedQuery, page, view: "calendar" });
  const calendarReturnHref = buildAdminListHref("/admin/events", { ...appliedQuery, page, view: "calendar", selectedDate: calendarDate });
  const today = formatTaipeiDateTimeLocal(new Date()).slice(0, 10);
  const initialCalendarDate = calendarDate ?? today;
  const [result, calendarEvents, templates, duplicateEvent] = await Promise.all([
    calendarView ? null : eventsService.getEvents({ page, pageSize, orderBy, orderDirection, search, status, publicationStatus }),
    calendarView ? loadInitialCalendar(initialCalendarDate, eventsService.getAdminCalendarEvents) : null,
    eventTemplatesService.list(),
    params.duplicate ? eventsService.getEventById(params.duplicate) : null,
  ]);
  const attendedCounts = result ? await eventsService.getAttendedCountsByEventIds(result.data.map((event) => event.id)) : {};
  const calendarHolidays = [
    ...getTaiwanHolidays(2026),
    ...getTaiwanHolidays(2027),
  ];
  const clearSearchHref = buildAdminListHref("/admin/events", { ...appliedQuery, search: undefined });
  return (
    <>
      <HeadingSection
        collection
        breadcrumb={
          <AdminBreadcrumbs
            items={[
              { href: "/admin", label: "管理總覽" },
              { label: "活動管理" },
            ]}
          />
        }
        title="活動管理"
        description="建立、編輯與管理社團活動，可進入活動詳情管理簽到。"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <nav
              className="inline-flex gap-0.5 rounded-md border border-(--border-default) bg-(--surface-subtle) p-0.5"
              aria-label="活動檢視"
            >
              <Link
                className={`btn rounded-sm px-2.5 py-1.5 text-xs ${!calendarView ? "primary" : "ghost"}`}
                href={listHref}
                aria-current={!calendarView ? "page" : undefined}
              >
                清單
              </Link>
              <Link
                className={`btn rounded-sm px-2.5 py-1.5 text-xs ${calendarView ? "primary" : "ghost"}`}
                href={calendarReturnHref}
                aria-current={calendarView ? "page" : undefined}
              >
                行事曆
              </Link>
            </nav>
            <EventActions
              key={`${params.template ?? ""}:${params.duplicate ?? ""}:${initialDate ?? ""}`}
              templates={templates}
              initialTemplateId={params.template}
              initialDate={initialDate}
              autoOpen={Boolean(params.template || params.duplicate || initialDate)}
              returnHref={calendarView ? calendarReturnHref : listHref}
              duplicateEvent={duplicateEvent ? {
                name: duplicateEvent.name,
                description: duplicateEvent.description,
                description_format: duplicateEvent.description_format,
                rich_description: duplicateEvent.rich_description,
                calendar_color: duplicateEvent.calendar_color,
              } : null}
            />
          </div>
        }
      />
      {calendarView ? (
        <section className="px-4 pb-6 sm:px-6 lg:px-8">
          <AdminEventCalendar key={calendarDate} holidays={calendarHolidays} calendarHref={calendarHref} initialCalendarDate={initialCalendarDate} initialEvents={calendarEvents} today={today} />
        </section>
      ) : null}
      {result ? (
        <section className="space-y-3 px-4 pb-6 sm:px-6 lg:px-8">
          <AdminToolbar className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-3 md:items-center xl:grid-cols-[minmax(0,1fr)_10rem_10rem_10rem]">
            <form
              className={`${adminSearchRowClassName} md:col-span-3 xl:col-span-1`}
              aria-label="搜尋活動"
            >
              <PreservedQueryFields
                query={appliedQuery}
                ownedKeys={["search"]}
              />
              <ClearableSearchInput
                initialValue={params.search}
                clearHref={clearSearchHref}
                name="search"
                placeholder="搜尋活動名稱或說明"
                className="w-full"
              />
              <Button
                type="submit"
                variant="primary"
                className="w-full sm:w-auto"
              >
                搜尋
              </Button>
            </form>
            <ImmediateQuerySelect
              appliedQuery={appliedQuery}
              basePath="/admin/events"
              queryKey="status"
              value={status ?? ""}
              aria-label="活動狀態"
              className="w-full"
            >
              <option value="">全部狀態</option>
              <option value="upcoming">即將開始</option>
              <option value="ongoing">進行中</option>
              <option value="ended">已結束</option>
            </ImmediateQuerySelect>
            <ImmediateQuerySelect
              appliedQuery={appliedQuery}
              basePath="/admin/events"
              queryKey="publication_status"
              value={publicationStatus ?? ""}
              aria-label="發布狀態"
              className="w-full"
            >
              <option value="">全部發布狀態</option>
              <option value="draft">草稿</option>
              <option value="published">已發布</option>
            </ImmediateQuerySelect>
            <ImmediateQuerySelect
              appliedQuery={appliedQuery}
              basePath="/admin/events"
              queryKey="orderBy"
              value={orderBy}
              aria-label="活動排序"
              className="w-full"
            >
              <option value="start_time">開始時間</option>
              <option value="end_time">結束時間</option>
              <option value="name">活動名稱</option>
              <option value="created_at">建立時間</option>
            </ImmediateQuerySelect>
          </AdminToolbar>
          <PaginatedCollection
            page={page}
            pageSize={pageSize}
            total={result.total}
            totalPages={result.totalPages}
            basePath="/admin/events"
            pageSizeOptions={[10, 20, 50, 100]}
            query={listQuery}
          >
            <EventRecords
              events={result.data}
              attendedCounts={attendedCounts}
              returnTo={listHref}
              hasQuery={Boolean(
                search || status || publicationStatus || page > 1,
              )}
            />
          </PaginatedCollection>
        </section>
      ) : null}
    </>
  );
}

export default withServerErrorReference(AdminEventsPage, "/admin/events");
