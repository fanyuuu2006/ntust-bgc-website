import "server-only";
import { readCountedRange } from "@/repositories/shared/postgrest";

import { supabase } from "@/libs/supabase/server";
import { throwRepositoryError } from "@/repositories/shared/errors";
import {
  buildPaginationResult,
  normalizePaginationOptions,
} from "@/repositories/shared/pagination";
import { buildIlikeSearch } from "@/repositories/shared/search";
import { OrderOptions, PaginationQuery } from "@/repositories/shared/types";
import { Event } from "@/types/database";

export type CreateEventInput = Pick<
  Event,
  "name" | "start_time" | "end_time" | "check_in_opens_at" | "check_in_closes_at"
> &
  Partial<Pick<Event, "description" | "description_format" | "rich_description" | "publication_status" | "calendar_color">>;

export type UpdateEventInput = Partial<
  Pick<
    Event,
    | "name"
    | "description" | "description_format" | "rich_description"
    | "start_time"
    | "end_time"
    | "check_in_opens_at"
    | "check_in_closes_at"
    | "publication_status"
    | "cancelled_at"
    | "calendar_color"
  >
>;

export type FindManyEventsOptions = PaginationQuery &
  OrderOptions<"start_time" | "end_time" | "created_at" | "name"> & {
    search?: string;
    publicationStatus?: "draft" | "published";
    excludeCancelled?: boolean;
    calendarRange?: { from: string; to: string };
    status?: "upcoming" | "ongoing" | "ended";
    /** 只取開始時間在此之後的活動，例如「即將舉行」列表 */
    startsAfter?: string;
    /** 只取開始時間在此之前的活動，例如「歷史活動」列表 */
    startsBefore?: string;
  };

export type PublicEvent = Pick<Event, "id" | "name" | "description" | "description_format" | "rich_description" | "start_time" | "end_time" | "cancelled_at" | "calendar_color">;

const PUBLIC_EVENTS_PAGE_SIZE = 500;
const PUBLIC_EVENTS_MAX_PAGES = 20;

async function findCalendarRange(from: string, to: string, visibility: "public" | "admin") {
  const events: (PublicEvent & Pick<Event, "publication_status">)[] = [];
  const seenIds = new Set<string>();
  for (let page = 0; page < PUBLIC_EVENTS_MAX_PAGES; page += 1) {
    const fromRow = page * PUBLIC_EVENTS_PAGE_SIZE;
    const toRow = fromRow + PUBLIC_EVENTS_PAGE_SIZE - 1;
    let query = supabase
      .from("events")
      .select("id,name,description,description_format,rich_description,start_time,end_time,cancelled_at,calendar_color,publication_status");
    if (visibility === "public") query = query.eq("publication_status", "published");
    const { data, error } = await query
      .lt("start_time", to)
      .gt("end_time", from)
      .order("start_time", { ascending: true })
      .order("id", { ascending: true })
      .range(fromRow, toRow);
    if (error) throwRepositoryError("行事曆活動查詢失敗", error);
    for (const event of data ?? []) {
      if (!seenIds.has(event.id)) {
        seenIds.add(event.id);
        events.push(event);
      }
    }
    if (!data || data.length < PUBLIC_EVENTS_PAGE_SIZE) return events;
  }
  throw new Error("行事曆活動資料超過單次查詢可安全處理的上限");
}

export const eventsRepository = {
  findPublishedById: async (id: string): Promise<PublicEvent | null> => {
    const { data, error } = await supabase
      .from("events")
      .select("id,name,description,description_format,rich_description,start_time,end_time,cancelled_at,calendar_color")
      .eq("id", id)
      .eq("publication_status", "published")
      .maybeSingle();
    if (error) throwRepositoryError("取得公開活動失敗", error);
    return data;
  },
  findPublishedInRange: async (from: string, to: string): Promise<PublicEvent[]> => {
    return findCalendarRange(from, to, "public");
  },
  findCalendarRange,
  findUpcomingPublished: async (limit = 3): Promise<PublicEvent[]> => {
    const { data, error } = await supabase
      .from("events")
      .select("id,name,description,description_format,rich_description,start_time,end_time,cancelled_at,calendar_color")
      .eq("publication_status", "published")
      .gte("start_time", new Date().toISOString())
      .order("start_time", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit);
    if (error) throwRepositoryError("取得公開近期活動失敗", error);
    return data ?? [];
  },
  findMany: async (options: FindManyEventsOptions = {}) => {
    const { page, pageSize, from, to } = normalizePaginationOptions({
      page: options.page,
      pageSize: options.pageSize,
    });
    const orderBy = options.orderBy ?? "start_time";
    const orderDirection = options.orderDirection ?? "desc";

    let query = supabase.from("events").select("*", { count: "exact" });

    const keyword = options.search?.trim();
    if (keyword) {
      query = query.or(buildIlikeSearch(["name", "description"], keyword));
    }

    if (options.publicationStatus) {
      query = query.eq("publication_status", options.publicationStatus);
    }
    if (options.excludeCancelled) query = query.is("cancelled_at", null);
    if (options.calendarRange) {
      query = query.lt("start_time", options.calendarRange.to).gt("end_time", options.calendarRange.from);
    }

    if (options.startsAfter) {
      query = query.gte("start_time", options.startsAfter);
    }

    if (options.startsBefore) {
      query = query.lte("start_time", options.startsBefore);
    }

    if (options.status) {
      const now = new Date().toISOString();
      if (options.status === "upcoming") query = query.gt("start_time", now);
      if (options.status === "ongoing") query = query.lte("start_time", now).gte("end_time", now);
      if (options.status === "ended") query = query.lt("end_time", now);
    }

    query = query
      .order(orderBy, { ascending: orderDirection === "asc" })
      .order("id", { ascending: true });

    const { data, error, count } = await readCountedRange(query, from, to);
    if (error) throwRepositoryError("取得活動列表失敗", error);

    return buildPaginationResult<Event>(data ?? [], count, page, pageSize);
  },

  findById: async (id: string): Promise<Event | null> => {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throwRepositoryError("依 ID 尋找活動失敗", error);
    return data;
  },

  findManyByIds: async (ids: string[]): Promise<Event[]> => {
    if (ids.length === 0) return [];
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .in("id", ids);
    if (error) throwRepositoryError("依 ID 批次尋找活動失敗", error);
    return data ?? [];
  },

  /**
   * 取得即將舉行的活動（start_time 尚未到），供首頁 / 儀表板等處使用。
   */
  findUpcoming: async (limit = 5): Promise<Event[]> => {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .gte("start_time", new Date().toISOString())
      .order("start_time", { ascending: true })
      .limit(limit);
    if (error) throwRepositoryError("取得即將舉行活動失敗", error);
    return data ?? [];
  },

  findOpenForSelfCheckIn: async (now: string): Promise<Pick<Event, "id" | "name" | "start_time" | "end_time" | "publication_status" | "cancelled_at">[]> => {
    const { data, error } = await supabase
      .from("events")
      .select("id,name,start_time,end_time,publication_status,cancelled_at")
      .eq("publication_status", "published")
      .not("check_in_opens_at", "is", null)
      .not("check_in_closes_at", "is", null)
      .lte("check_in_opens_at", now)
      .gte("check_in_closes_at", now)
      .order("check_in_closes_at", { ascending: true });

    if (error) throwRepositoryError("查詢可自助簽到活動失敗", error);
    return data ?? [];
  },

  create: async (payload: CreateEventInput): Promise<Event> => {
    const { data, error } = await supabase
      .from("events")
      .insert(payload)
      .select()
      .single();
    if (error) throwRepositoryError("建立活動失敗", error);
    return data;
  },

  updateById: async (
    id: string,
    payload: UpdateEventInput,
  ): Promise<Event | null> => {
    if (Object.keys(payload).length === 0) {
      return eventsRepository.findById(id);
    }

    const { data, error } = await supabase
      .from("events")
      .update(payload)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throwRepositoryError("更新活動失敗", error);
    return data;
  },

  cancelById: async (id: string, cancelledAt: string): Promise<Event | null> => {
    const { data, error } = await supabase
      .from("events")
      .update({ cancelled_at: cancelledAt })
      .eq("id", id)
      .is("cancelled_at", null)
      .select()
      .maybeSingle();
    if (error) throwRepositoryError("取消活動失敗", error);
    return data;
  },

  restoreById: async (id: string): Promise<Event | null> => {
    const { data, error } = await supabase
      .from("events")
      .update({ cancelled_at: null })
      .eq("id", id)
      .not("cancelled_at", "is", null)
      .select()
      .maybeSingle();
    if (error) throwRepositoryError("恢復活動失敗", error);
    return data;
  },

  deleteById: async (id: string): Promise<void> => {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) throwRepositoryError("刪除活動失敗", error);
  },
};
