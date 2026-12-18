"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/Modal";
import { CalendarSurface } from "@/components/calendar/CalendarSurface";
import { useHydrated } from "@/hooks/useHydrated";
import { EventDetailsContent } from "./EventDetailsContent";
import {
  addPocMonths,
  formatPocDateInput,
  formatPocSelectedDate,
  formatPocTimeRange,
  getEventsForDate,
  getEventsForMonth,
  getPocMonthDays,
  isPocSunday,
  isPocSaturday,
  type PocCalendarEvent,
} from "./calendar-utils";
import { getTaiwanHoliday, type CalendarHoliday } from "./calendar-holidays";
import { isCalendarColor } from "@/utils/calendar-color";
import { addDaysToDateOnly, isValidDateOnly } from "@/utils/date";
import "./calendar.css";
// CalendarSurface supplies the shared event-calendar-layout shell used by PublicEventCalendar.
function eventTone(event: PocCalendarEvent) {
  return event.color ?? "blue";
}

function eventStyle(event: PocCalendarEvent): CSSProperties | undefined {
  return isCalendarColor(event.calendarColor)
    ? ({ "--event-color": event.calendarColor } as CSSProperties)
    : undefined;
}

function eventColorClass(event: PocCalendarEvent, prefix: string) {
  return isCalendarColor(event.calendarColor) ? `${prefix}-custom` : `${prefix}-${eventTone(event)}`;
}

function PocEventCard({
  event,
  onOpen,
  disabled,
}: {
  event: PocCalendarEvent;
  onOpen: (event: PocCalendarEvent) => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`event-calendar-event-card ${eventColorClass(event, "event-calendar-event-card")}${event.cancelled ? " event-calendar-event-card-cancelled" : ""}`}
      style={eventStyle(event)}
      aria-haspopup="dialog"
      aria-label={`${event.title}，${formatPocTimeRange(event)}${event.cancelled ? "，已取消" : ""}${event.publicationStatus === "draft" ? "，草稿" : ""}，查看詳情`}
      onClick={() => onOpen(event)}
    >
      <span className="event-calendar-event-card-main">
        <span className="event-calendar-event-card-title-row">
          <strong className="event-calendar-event-card-title">{event.title}</strong>
          {event.cancelled || event.publicationStatus === "draft" ? (
            <Badge tone={event.cancelled ? "danger" : "warning"} className="calendar-status-badge">
              {event.cancelled ? "已取消" : "草稿"}
            </Badge>
          ) : null}
        </span>
      </span>
      <span className="event-calendar-event-card-time">{formatPocTimeRange(event)}</span>
      <ChevronRight aria-hidden="true" className="event-calendar-event-card-action" />
    </button>
  );
}

function PocEventList({ events, onOpen, disabled }: { events: PocCalendarEvent[]; onOpen: (event: PocCalendarEvent) => void; disabled: boolean }) {
  return (
    <ul className="event-calendar-event-list">
      {events.map((event) => (
        <li key={event.id}><PocEventCard event={event} onOpen={onOpen} disabled={disabled} /></li>
      ))}
    </ul>
  );
}

function CalendarDayEvents({ events }: { events: PocCalendarEvent[] }) {
  if (!events.length) return null;
  const previews = events.slice(0, 2);
  const remaining = events.length - previews.length;

  return (
    <span className="event-calendar-month-event-list" aria-hidden="true">
      <span className="event-calendar-event-previews">
        {previews.map((event) => (
          <span
            key={event.id}
            className={`event-calendar-event-chip ${eventColorClass(event, "event-calendar-marker")}${event.cancelled ? " event-calendar-marker-cancelled" : ""}`}
            style={eventStyle(event)}
          >
            <span className="event-calendar-month-event-indicator" />
            <span className="event-calendar-event-label">{event.cancelled ? "已取消 · " : event.publicationStatus === "draft" ? "草稿 · " : ""}{event.title}</span>
          </span>
        ))}
      </span>
      {remaining > 0 ? <span className="event-calendar-event-more">+{remaining}</span> : null}
    </span>
  );
}

export function EventCalendar({
  events: providedEvents,
  onMonthChange,
  renderEventActions,
  holidays,
  onQuickCreate,
  dataStatus = "ready",
  hasSnapshot = dataStatus === "ready",
  onRetry,
  retryLabel = "重新載入",
  initialCalendarDate,
  today = initialCalendarDate,
}: {
  events: PocCalendarEvent[];
  onMonthChange?: (month: string) => void;
  renderEventActions?: (event: PocCalendarEvent, selectedDate: string) => ReactNode;
  holidays?: CalendarHoliday[];
  onQuickCreate?: (date: string) => void;
  dataStatus?: "loading" | "ready" | "error";
  hasSnapshot?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  initialCalendarDate: string;
  today?: string;
}) {
  const hydrated = useHydrated();
  const [view, setView] = useState<"month" | "list">("month");
  const [month, setMonth] = useState(`${initialCalendarDate.slice(0, 7)}-01`);
  const [selectedDate, setSelectedDate] = useState(initialCalendarDate);
  const [selectedEvent, setSelectedEvent] = useState<PocCalendarEvent | null>(
    null,
  );
  const [notice, setNotice] = useState("尚未選取活動或日期");
  const monthInputRef = useRef<HTMLInputElement>(null);
  const monthGridRef = useRef<HTMLDivElement>(null);
  const pendingDateFocus = useRef<string | null>(null);
  const [supportsShowPicker, setSupportsShowPicker] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSupportsShowPicker(
        typeof HTMLInputElement !== "undefined" &&
          "showPicker" in HTMLInputElement.prototype,
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const events = useMemo(() => providedEvents, [providedEvents]);
  const monthDays = useMemo(() => getPocMonthDays(month), [month]);
  const weeks = useMemo(() => Array.from({ length: monthDays.length / 7 }, (_, index) => monthDays.slice(index * 7, index * 7 + 7)), [monthDays]);
  useEffect(() => {
    if (!pendingDateFocus.current) return;
    monthGridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${pendingDateFocus.current}"]`)?.focus();
    pendingDateFocus.current = null;
  }, [month, selectedDate]);
  const selectedEvents = getEventsForDate(events, selectedDate);
  const listEvents = useMemo(
    () => getEventsForMonth(events, month),
    [events, month],
  );
  const listGroups = useMemo(() => {
    const monthEventIds = new Set(listEvents.map((event) => event.id));
    return monthDays
      .filter((day) => !day.outsideMonth)
      .reduce<Map<string, PocCalendarEvent[]>>((groups, day) => {
        const dateEvents = getEventsForDate(events, day.date).filter((event) =>
          monthEventIds.has(event.id),
        );
        if (dateEvents.length)
          groups.set(
            day.date,
            dateEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
          );
        return groups;
      }, new Map());
  }, [events, listEvents, monthDays]);
  const monthTitle =
    month.slice(0, 4) + " 年 " + Number(month.slice(5, 7)) + " 月";
  const selectDate = (date: string) => {
    setSelectedDate(date);
    setNotice("已選取日期：" + date);
  };
  const moveDateFocus = (event: KeyboardEvent<HTMLButtonElement>, date: string, dayIndex: number) => {
    const offsets: Record<string, number | undefined> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
      Home: -dayIndex, End: 6 - dayIndex,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    if (offset === 0) return;
    const next = addDaysToDateOnly(date, offset);
    if (!monthDays.some((day) => day.date === next)) {
      setMonth(`${next.slice(0, 7)}-01`);
      onMonthChange?.(next.slice(0, 7));
    }
    pendingDateFocus.current = next;
    selectDate(next);
  };
  const navigateMonth = (offset: number) => {
    const next = addPocMonths(month, offset);
    setMonth(next);
    onMonthChange?.(next.slice(0, 7));
    if (selectedDate.slice(0, 7) !== next.slice(0, 7)) setSelectedDate(next);
  };
  const goToday = () => {
    const today = formatPocDateInput(new Date());
    setMonth(today.slice(0, 7) + "-01");
    onMonthChange?.(today.slice(0, 7));
    setSelectedDate(today);
  };
  const handleMonthInput = (value: string) => {
    if (!isValidDateOnly(`${value}-01`)) return;
    const year = Number(value.slice(0, 4));
    const monthNumber = Number(value.slice(5, 7));
    const day = Math.min(
      Number(selectedDate.slice(8, 10)),
      new Date(Date.UTC(year, monthNumber, 0)).getUTCDate(),
    );
    setMonth(value + "-01");
    onMonthChange?.(value);
    setSelectedDate(value + "-" + String(day).padStart(2, "0"));
  };
  const openMonthPicker = () => {
    const input = monthInputRef.current as
      | (HTMLInputElement & { showPicker?: () => void })
      | null;
    if (!input) return;
    if (supportsShowPicker && typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        setSupportsShowPicker(false);
      }
    }
    input.focus();
  };
  return (
    <section className="event-calendar-frame w-full min-w-0 py-2 sm:py-4">
      <p className="sr-only" role="status">
        {dataStatus === "loading" ? (hasSnapshot ? "正在更新活動…" : "正在載入活動…") : notice}
      </p>
      <div className="event-calendar-toolbar mb-3" role="group" aria-label="月份導覽">
        <div className="event-calendar-navigation">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label="上一個月"
            disabled={!hydrated}
            onClick={() => navigateMonth(-1)}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label="下一個月"
            disabled={!hydrated}
            onClick={() => navigateMonth(1)}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={goToday} disabled={!hydrated}>
            今天
          </Button>
        </div>
        {supportsShowPicker ? (
          <button
            type="button"
            className="event-calendar-month-title"
            onClick={openMonthPicker}
            aria-haspopup="dialog"
            aria-label={`選擇年月，目前為${monthTitle}`}
          >
            <Calendar aria-hidden="true" className="event-calendar-month-title-icon" />
            <span>{monthTitle}</span>
            <ChevronDown
              aria-hidden="true"
              className="event-calendar-month-title-chevron"
            />
          </button>
        ) : null}
        <input
          ref={monthInputRef}
          className={
            supportsShowPicker
              ? "event-calendar-month-input-native event-calendar-month-input-native-hidden"
              : "event-calendar-month-input-native"
          }
          aria-label="選擇年月"
          type="month"
          disabled={!hydrated}
          value={month.slice(0, 7)}
          onChange={(event) => handleMonthInput(event.target.value)}
        />
        <div
          className="event-calendar-view-switch"
          role="group"
          aria-label="行事曆視圖控制"
        >
          <Button
            type="button"
            size="sm"
            variant={view === "month" ? "primary" : "ghost"}
            aria-pressed={view === "month"}
            disabled={!hydrated}
            onClick={() => setView("month")}
          >
            月曆
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === "list" ? "primary" : "ghost"}
            aria-pressed={view === "list"}
            disabled={!hydrated}
            onClick={() => setView("list")}
          >
            列表
          </Button>
        </div>
      </div>
      {dataStatus === "error" && onRetry ? (
        <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-(--border-default) bg-(--surface-default) p-3">
          <p className="text-sm">{hasSnapshot ? "無法更新活動，目前顯示上次載入的資料。" : "活動載入失敗，請重新載入。"}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={!hydrated}>{retryLabel}</Button>
        </div>
      ) : null}
      <CalendarSurface>
        <section
          className={view === "month" ? "event-calendar-surface" : "event-calendar-surface event-calendar-surface-agenda"}
          aria-label="活動行事曆"
        >
          {view === "month" ? (
            <div ref={monthGridRef} className="event-calendar-month-grid" role="grid" aria-label={monthTitle} aria-busy={dataStatus === "loading"}>
              <div className="event-calendar-week-row" role="row">
              {["日", "一", "二", "三", "四", "五", "六"].map((day) => (
                <div className={`event-calendar-weekday${day === "日" ? " event-calendar-weekday-sunday" : day === "六" ? " event-calendar-weekday-saturday" : ""}`} role="columnheader" key={day}>
                  <span className="sr-only">週</span>{day}
                </div>
              ))}
              </div>
              {weeks.map((week) => <div className="event-calendar-week-row" role="row" key={week[0].date}>
              {week.map(({ date, day, outsideMonth }, dayIndex) => {
                const dayEvents = getEventsForDate(events, date);
                const holiday = holidays ? holidays.find((item) => item.date === date) : getTaiwanHoliday(date);
                const isSunday = isPocSunday(date);
                const isSaturday = isPocSaturday(date);
                const isSelected = date === selectedDate;
                const isToday = date === today;
                return (
                  <div role="gridcell" aria-selected={isSelected} className="event-calendar-grid-cell" key={date}>
                  <button
                    type="button"
                    data-date={date}
                    disabled={!hydrated}
                    tabIndex={isSelected ? 0 : -1}
                    className={
                      "event-calendar-month-cell" +
                      (outsideMonth ? " event-calendar-month-cell-outside" : "") +
                      (isSelected ? " event-calendar-month-cell-selected" : "") +
                      (isToday ? " event-calendar-month-cell-today" : "") +
                      (isSunday ? " event-calendar-month-cell-sunday" : "") +
                      (isSaturday ? " event-calendar-month-cell-saturday" : "") +
                      (holiday?.kind === "holiday" ? " event-calendar-month-cell-holiday" : "") +
                      (holiday?.kind === "makeup_workday" ? " event-calendar-month-cell-makeup-workday" : "")
                    }
                    aria-label={
                      "選取" +
                      formatPocSelectedDate(date) +
                      (hasSnapshot ? `，${dayEvents.length} 個活動` : "") +
                      (holiday ? `，${holiday.name}` : "")
                    }
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => selectDate(date)}
                    onKeyDown={(event) => moveDateFocus(event, date, dayIndex)}
                  >
                    <span className="event-calendar-month-day-number">{day}</span>
                    {holiday ? (
                      <span className="event-calendar-holiday-label" title={holiday.name}>
                        {holiday.shortName ?? holiday.name}
                      </span>
                    ) : null}
                    <CalendarDayEvents events={dayEvents} />
                  </button></div>
                );
              })}
              </div>)}
            </div>
          ) : (
            <div className="event-calendar-agenda-list" aria-label="活動列表" aria-busy={dataStatus === "loading"}>
              {listGroups.size ? (
                Array.from(listGroups, ([date, dateEvents]) => (
                  <section className="event-calendar-list-group" key={date}>
                    <div className="event-calendar-list-group-heading">
                      <div>
                        <h3 className="event-calendar-list-group-title">{formatPocSelectedDate(date)}</h3>
                        {getTaiwanHoliday(date) ? <p className="event-calendar-list-holiday">{getTaiwanHoliday(date)?.name}</p> : null}
                      </div>
                      <span>{dateEvents.length} 個活動</span>
                    </div>
                    <PocEventList events={dateEvents} onOpen={setSelectedEvent} disabled={!hydrated} />
                  </section>
                ))
              ) : hasSnapshot || dataStatus === "loading" ? (
                <p className="event-calendar-agenda-message">
                  {hasSnapshot ? "本月無活動" : "正在載入活動…"}
                </p>
              ) : null}
            </div>
          )}
        </section>
        {view === "month" ? (
          <section
            className="event-calendar-selected-day"
            aria-labelledby="event-calendar-selected-day-title"
            aria-busy={dataStatus === "loading"}
          >
            <div className="event-calendar-agenda-toolbar">
              <div className="min-w-0">
                <h2 id="event-calendar-selected-day-title">
                  {formatPocSelectedDate(selectedDate)}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-(--text-muted)">
                  {selectedEvents.length > 0 ? <span>{selectedEvents.length} 個活動</span> : null}
                  {getTaiwanHoliday(selectedDate) ? <p className="event-calendar-selected-holiday">{getTaiwanHoliday(selectedDate)?.name}</p> : null}
                </div>
              </div>
              {onQuickCreate ? <Button type="button" size="sm" variant="outline" className="shrink-0" aria-describedby="event-calendar-selected-day-title" onClick={() => onQuickCreate(selectedDate)} disabled={!hydrated}>新增活動</Button> : null}
            </div>
            {selectedEvents.length ? (
              <PocEventList events={selectedEvents} onOpen={setSelectedEvent} disabled={!hydrated} />
            ) : (
              <p className="event-calendar-agenda-message">
                {hasSnapshot ? "當日無活動" : dataStatus === "error" ? "暫時無法確認當日活動" : "正在載入當日活動…"}
              </p>
            )}
          </section>
        ) : null}
      </CalendarSurface>
      <Modal
        open={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title="活動詳情"
        size="md"
      >
        {selectedEvent ? <EventDetailsContent event={selectedEvent} /> : null}
        {selectedEvent && renderEventActions ? (
          <div className="event-calendar-event-modal-footer">
            <div className="event-calendar-event-modal-actions">
              {renderEventActions(selectedEvent, selectedDate)}
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
