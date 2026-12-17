import "server-only";
import { readCountedRange } from "@/repositories/shared/postgrest";

import { supabase } from "@/libs/supabase/server";
import { throwRepositoryError } from "@/repositories/shared/errors";
import {
  buildPaginationResult,
  normalizePaginationOptions,
} from "@/repositories/shared/pagination";
import { OrderOptions, PaginationQuery } from "@/repositories/shared/types";
import {
  AttendanceStatus,
  Event,
  EventAttendance,
  EventAttendanceId,
} from "@/types/database";
import { getTaipeiDateOnlyInstantRange } from "@/utils/date";

export type EventAttendanceWithEvent = EventAttendance & {
  event: Pick<Event, "id" | "name" | "start_time"> | null;
};

type CreateEventAttendanceInput = Pick<
  EventAttendance,
  "user_id" | "event_id"
> &
  Partial<Pick<EventAttendance, "attended_at" | "status">>;

type UpdateEventAttendanceInput = Partial<
  Pick<EventAttendance, "attended_at" | "status">
>;

export type BulkUpdateEventAttendanceItem = Pick<
  EventAttendance,
  "id" | "status" | "attended_at"
>;

type BulkUpdateEventAttendancesRpcResult = {
  outcome: "updated" | "conflict";
  updated_count?: number;
};

type BulkDeleteEventAttendancesRpcResult = {
  outcome: "deleted" | "conflict";
  deleted_count?: number;
};

export type FindManyEventAttendancesOptions = PaginationQuery &
  OrderOptions<"attended_at"> & {
    status?: AttendanceStatus | AttendanceStatus[];
    user_id?: string | string[];
    event_id?: string;
  };

const EVENT_ATTENDANCE_WITH_EVENT_SELECT =
  "*, event:events(id, name, start_time)";

export const eventAttendancesRepository = {
  countByEventId: async (eventId: string, statuses?: AttendanceStatus[]): Promise<number> => {
    let query = supabase
      .from("event_attendances")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId);
    if (statuses && statuses.length > 0) query = query.in("status", statuses);
    const { count, error } = await query;

    if (error) throwRepositoryError("統計活動簽到紀錄失敗", error);
    return count ?? 0;
  },

  countByEventIds: async (eventIds: string[], statuses: AttendanceStatus[] = ["present", "late"]): Promise<Record<string, number>> => {
    if (!eventIds.length) return {};
    const { data, error } = await supabase.from("event_attendances").select("event_id, status").in("event_id", eventIds).in("status", statuses);
    if (error) throwRepositoryError("批次取得活動簽到數失敗", error);
    return (data ?? []).reduce<Record<string, number>>((counts, row) => {
      counts[row.event_id] = (counts[row.event_id] ?? 0) + 1;
      return counts;
    }, {});
  },

  /**
   * 通用列表查詢，供管理後台（跨使用者、跨活動）使用。
   */
  findMany: async (options: FindManyEventAttendancesOptions = {}) => {
    const { page, pageSize, from, to } = normalizePaginationOptions({
      page: options.page,
      pageSize: options.pageSize,
      maxPageSize: options.maxPageSize,
    });
    const orderBy = options.orderBy ?? "attended_at";
    const orderDirection = options.orderDirection ?? "desc";

    if (Array.isArray(options.user_id) && options.user_id.length === 0) {
      return buildPaginationResult<EventAttendanceWithEvent>([], 0, page, pageSize);
    }

    let query = supabase
      .from("event_attendances")
      .select(EVENT_ATTENDANCE_WITH_EVENT_SELECT, { count: "exact" });

    if (options.status) {
      query = Array.isArray(options.status)
        ? query.in("status", options.status)
        : query.eq("status", options.status);
    }

    if (options.user_id) {
      query = Array.isArray(options.user_id)
        ? query.in("user_id", options.user_id)
        : query.eq("user_id", options.user_id);
    }

    if (options.event_id) {
      query = query.eq("event_id", options.event_id);
    }

    query = query
      .order(orderBy, { ascending: orderDirection === "asc" })
      .order("id", { ascending: true });

    const { data, error, count } = await readCountedRange(query, from, to);
    if (error) throwRepositoryError("取得簽到紀錄列表失敗", error);

    return buildPaginationResult<EventAttendanceWithEvent>(
      (data as EventAttendanceWithEvent[] | null) ?? [],
      count,
      page,
      pageSize,
    );
  },

  findById: async (id: EventAttendanceId): Promise<EventAttendance | null> => {
    const { data, error } = await supabase
      .from("event_attendances")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throwRepositoryError("依 ID 尋找簽到紀錄失敗", error);
    return data;
  },

  /**
   * 檢查使用者是否已對某活動簽到，避免重複簽到。
   */
  findByUserIdAndEventId: async (
    userId: string,
    eventId: string,
  ): Promise<EventAttendance | null> => {
    const { data, error } = await supabase
      .from("event_attendances")
      .select("*")
      .eq("user_id", userId)
      .eq("event_id", eventId)
      .maybeSingle();
    if (error) throwRepositoryError("檢查使用者簽到狀態失敗", error);
    return data;
  },

  findManyByUserIdAndEventIds: async (
    userId: string,
    eventIds: string[],
  ): Promise<Pick<EventAttendance, "event_id">[]> => {
    if (eventIds.length === 0) return [];

    const { data, error } = await supabase
      .from("event_attendances")
      .select("event_id")
      .eq("user_id", userId)
      .in("event_id", eventIds);

    if (error) throwRepositoryError("查詢使用者簽到紀錄失敗", error);
    return data ?? [];
  },

  /**
   * 計算使用者的活動出席次數。
   * @param statuses 篩選狀態（例如只算 "present"），不傳則計算所有狀態
   */
  countByUserId: async (
    userId: string,
    statuses?: AttendanceStatus[],
  ): Promise<number> => {
    let query = supabase
      .from("event_attendances")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    if (statuses && statuses.length > 0) {
      query = query.in("status", statuses);
    }

    const { count, error } = await query;
    if (error) throwRepositoryError("計算使用者社課簽到次數失敗", error);
    return count ?? 0;
  },


  /**
   * 計算使用者在指定學年度的活動出席次數。
   *
   * event_attendances 本身沒有學年度欄位，是透過關聯的
   * events.start_time 是否落在該學年度的 start_date ~ end_date
   * 區間內來判斷，因此需要先取得該學年度的區間。
   */
  countByUserIdAndAcademicYear: async (
    userId: string,
    academicYearId: string,
    statuses?: AttendanceStatus[],
  ): Promise<number> => {
    const { data: academicYear, error: yearError } = await supabase
      .from("academic_years")
      .select("start_date, end_date")
      .eq("id", academicYearId)
      .single();

    if (yearError || !academicYear) {
      throwRepositoryError("查無此學年度資料", yearError ?? undefined);
    }

    return eventAttendancesRepository.countByUserIdAndDateRange(userId, academicYear, statuses);
  },

  /** 已取得學年度界線時直接重用，不再為相同統計查一次 academic_years。 */
  countByUserIdAndDateRange: async (
    userId: string,
    academicYear: { start_date: string; end_date: string },
    statuses?: AttendanceStatus[],
  ): Promise<number> => {
    const { startInclusive, endExclusive } = getTaipeiDateOnlyInstantRange(
      academicYear.start_date,
      academicYear.end_date,
    );
    let query = supabase
      .from("event_attendances")
      .select("id, events!inner(start_time)", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("events.start_time", startInclusive)
      .lt("events.start_time", endExclusive);

    if (statuses && statuses.length > 0) {
      query = query.in("status", statuses);
    }

    const { count, error } = await query;
    if (error) throwRepositoryError("計算使用者社課簽到次數失敗", error);
    return count ?? 0;
  },

  create: async (
    payload: CreateEventAttendanceInput,
  ): Promise<EventAttendance> => {
    const { data, error } = await supabase
      .from("event_attendances")
      .insert(payload)
      .select()
      .single();
    if (error) throwRepositoryError("建立簽到紀錄失敗", error);
    return data;
  },

  updateById: async (
    id: EventAttendanceId,
    payload: UpdateEventAttendanceInput,
  ): Promise<EventAttendance | null> => {
    if (Object.keys(payload).length === 0) {
      return eventAttendancesRepository.findById(id);
    }

    const { data, error } = await supabase
      .from("event_attendances")
      .update(payload)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throwRepositoryError("更新簽到紀錄失敗", error);
    return data;
  },

  updateManyStatusForEvent: async (
    eventId: string,
    records: BulkUpdateEventAttendanceItem[],
    status: AttendanceStatus,
  ): Promise<
    | { outcome: "updated"; updatedCount: number }
    | { outcome: "conflict" }
  > => {
    const { data, error } = await supabase.rpc(
      "update_event_attendances_status",
      {
        p_event_id: eventId,
        p_items: records.map((record) => ({
          id: record.id,
          expected_status: record.status,
          expected_attended_at: record.attended_at,
        })),
        p_status: status,
      },
    );
    if (error) throwRepositoryError("批次更新活動簽到狀態失敗", error);

    const result = data as BulkUpdateEventAttendancesRpcResult | null;
    if (result?.outcome !== "updated") return { outcome: "conflict" };
    return {
      outcome: "updated",
      updatedCount: result.updated_count ?? 0,
    };
  },

  deleteManyForEvent: async (
    eventId: string,
    records: BulkUpdateEventAttendanceItem[],
  ): Promise<
    | { outcome: "updated"; updatedCount: number }
    | { outcome: "conflict" }
  > => {
    const { data, error } = await supabase.rpc(
      "delete_event_attendances",
      {
        p_event_id: eventId,
        p_items: records.map((record) => ({
          id: record.id,
          expected_status: record.status,
          expected_attended_at: record.attended_at,
        })),
      },
    );
    if (error) throwRepositoryError("批次刪除活動簽到紀錄失敗", error);

    const result = data as BulkDeleteEventAttendancesRpcResult | null;
    if (result?.outcome !== "deleted") return { outcome: "conflict" };
    return {
      outcome: "updated",
      updatedCount: result.deleted_count ?? 0,
    };
  },

  deleteById: async (id: EventAttendanceId): Promise<void> => {
    const { error } = await supabase
      .from("event_attendances")
      .delete()
      .eq("id", id);
    if (error) throwRepositoryError("刪除簽到紀錄失敗", error);
  },
};
