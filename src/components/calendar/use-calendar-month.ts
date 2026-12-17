"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toCalendarEvent, type CalendarApiEvent } from "./calendar-events";
import { getPocCalendarViewRange, type PocCalendarEvent } from "./calendar-utils";

const CACHE_AGE = 2 * 60 * 1000;
const CACHE_MONTHS = 6;
type Snapshot = { events: PocCalendarEvent[]; fetchedAt: number };
type MonthState = {
  month: string;
  snapshot: Snapshot | null;
  status: "ready" | "loading" | "error";
};

export function useCalendarMonth(
  endpoint: "/api/events" | "/api/admin/events",
  initialDate: string,
  initialEvents: PocCalendarEvent[] | null,
) {
  const [state, setState] = useState<MonthState>(() => ({
    month: initialDate.slice(0, 7),
    snapshot: initialEvents ? { events: initialEvents, fetchedAt: Date.now() } : null,
    status: initialEvents ? "ready" : "error",
  }));
  const [request, setRequest] = useState<{ month: string } | null>(null);
  const cache = useRef(new Map<string, Snapshot>());

  function changeMonth(month: string) {
    if (month === state.month) return;
    if (state.snapshot) cache.current.set(state.month, state.snapshot);
    const snapshot = cache.current.get(month) ?? null;
    const fresh = snapshot !== null && Date.now() - snapshot.fetchedAt < CACHE_AGE;
    setState({ month, snapshot, status: fresh ? "ready" : "loading" });
    setRequest(fresh ? null : { month });
  }

  const refresh = useCallback(() => {
    cache.current.clear();
    setState((current) => ({
      ...current,
      snapshot: current.snapshot && { ...current.snapshot, fetchedAt: 0 },
      status: "loading",
    }));
    setRequest({ month: state.month });
  }, [state.month]);

  useEffect(() => {
    if (!request) return;
    const { month } = request;
    const controller = new AbortController();
    const params = new URLSearchParams(getPocCalendarViewRange(`${month}-01`));
    void fetch(`${endpoint}?${params}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Calendar request failed");
        const payload: { data: CalendarApiEvent[] } = await response.json();
        const snapshot = { events: payload.data.map(toCalendarEvent), fetchedAt: Date.now() };
        if (controller.signal.aborted) return;
        cache.current.delete(month);
        cache.current.set(month, snapshot);
        const oldest = cache.current.keys().next().value;
        if (cache.current.size > CACHE_MONTHS && oldest) cache.current.delete(oldest);
        setState((current) => current.month === month ? { month, snapshot, status: "ready" } : current);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState((current) => current.month === month ? { ...current, status: "error" } : current);
        }
      });
    return () => controller.abort();
  }, [endpoint, request]);

  useEffect(() => {
    if (endpoint !== "/api/admin/events") return;
    window.addEventListener("admin-events-updated", refresh);
    return () => window.removeEventListener("admin-events-updated", refresh);
  }, [endpoint, refresh]);

  return {
    events: state.snapshot?.events ?? [],
    status: state.status,
    hasSnapshot: state.snapshot !== null,
    changeMonth,
    refresh,
  };
}
