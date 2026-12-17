import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import type { Event, EventSeries } from "@/types/database";
import { formatAdminDateTime } from "@/utils/date";
import { formatRecurrenceEnding, formatRecurrenceSummary } from "@/utils/recurrence-summary";

export function EventSeriesOccurrences({ series, occurrences, returnTo }: { series: EventSeries; occurrences: Event[]; returnTo: string }) {
  const rule = series.recurrence_rule as Parameters<typeof formatRecurrenceSummary>[0];
  return <section className="min-w-0 rounded-xl border border-(--border-default) p-4" aria-labelledby="event-series-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="event-series-title" className="text-base font-semibold">系列活動</h2><p className="mt-1 text-sm text-(--text-secondary)">{formatRecurrenceSummary(rule)} · {formatRecurrenceEnding(rule)} · {series.timezone}</p></div><Badge tone="info">{occurrences.length} 場</Badge></div>
    {occurrences.length ? <ul className="mt-4 divide-y divide-(--border-default)">{occurrences.map((occurrence) => <li key={occurrence.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><Link className="font-medium hover:underline" href={`/admin/events/${occurrence.id}?returnTo=${encodeURIComponent(returnTo)}`}>{formatAdminDateTime(occurrence.start_time)}</Link><p className="text-xs text-(--text-muted)">{formatAdminDateTime(occurrence.end_time)}</p></div><span className="flex flex-wrap gap-1.5"><Badge tone={occurrence.publication_status === "draft" ? "warning" : "success"}>{occurrence.publication_status === "draft" ? "草稿" : "已發布"}</Badge>{occurrence.cancelled_at ? <Badge tone="danger">已取消</Badge> : null}</span></li>)}</ul> : <p className="mt-4 text-sm text-(--text-muted)">目前沒有可顯示的系列場次。</p>}
  </section>;
}
