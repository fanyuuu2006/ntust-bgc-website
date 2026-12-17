import "server-only";
import { getCurrentAcademicYear } from "@/services/academic-years/current-academic-year";

import {
  eventsRepository,
  FindManyEventsOptions,
} from "@/repositories/events.repository";
import { attendanceInputSchema, attendanceUpdateSchema, bulkAttendanceUpdateSchema, createEventSchema, publicEventIdSchema, publicEventsQuerySchema, updateEventSchema } from "./events.schema";
import { usersRepository } from "@/repositories/users.repository";
import { userProfilesRepository } from "@/repositories/user-profiles.repository";
import {
  EventNotFoundError,
  EventHasAttendanceRecordsError,
  EventCheckInWindowError,
  EventCancelledError,
  EventAlreadyCancelledError,
  EventNotCancelledError,
  AttendanceAlreadyExistsError,
  AttendanceBatchConflictError,
  AttendanceNotFoundError,
  AttendanceUserNotFoundError,
  SelfCheckInAlreadyCompletedError,
  SelfCheckInClosedError,
  SelfCheckInMembershipRequiredError,
} from "./events.errors";
import {
  FindManyEventAttendancesOptions,
  eventAttendancesRepository,
} from "@/repositories/event-attendances.repository";
import { AttendanceStatus, EventAttendanceId } from "@/types/database";
import { membershipService } from "@/services/memberships/memberships.service";
import { RepositoryError } from "@/repositories/shared/errors";
import type { SelfCheckInEvent } from "./events.types";
/**
 * 「簽到次數」計入 present 與 late，不計入 absent，
 * 由這裡統一定義，避免呼叫端各自 filter 狀態。
 */
const COUNTED_STATUSES: AttendanceStatus[] = ["present", "late"];

function resolveCheckInWindow(
  opensAt: string | null,
  closesAt: string | null,
) {
  if ((opensAt === null) !== (closesAt === null)) {
    throw new EventCheckInWindowError("簽到開始與截止時間必須同時設定");
  }

  if (opensAt && closesAt && new Date(opensAt) > new Date(closesAt)) {
    throw new EventCheckInWindowError("簽到截止時間不得早於簽到開始時間");
  }

  return { check_in_opens_at: opensAt, check_in_closes_at: closesAt };
}

function isUniqueViolation(error: unknown): boolean {
  const source = error instanceof RepositoryError ? error.cause : error;
  return (
    typeof source === "object" &&
    source !== null &&
    "code" in source &&
    source.code === "23505"
  );
}

export const eventsService = {
  getEvents: async (options: FindManyEventsOptions = {}) => {
    return eventsRepository.findMany(options);
  },

  getAdminCalendarEvents: async (range: { from: string; to: string }) => {
    return eventsRepository.findCalendarRange(range.from, range.to, "admin");
  },

  getUpcomingEvents: async (limit?: number) => {
    return eventsRepository.findUpcoming(limit);
  },

  getEventById: async (id: string) => {
    return eventsRepository.findById(id);
  },

  getPublicEvents: async (query: unknown) => {
    const data = publicEventsQuerySchema.parse(query);
    const events = await eventsRepository.findPublishedInRange(data.from, data.to);
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      description: event.description,
      description_format: event.description_format,
      rich_description: event.rich_description,
      start_time: event.start_time,
      end_time: event.end_time,
      is_cancelled: event.cancelled_at !== null,
      calendar_color: event.calendar_color,
    }));
  },

  getPublicUpcomingEvents: async (limit = 3) => {
    const events = await eventsRepository.findUpcomingPublished(limit);
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      description: event.description,
      description_format: event.description_format,
      rich_description: event.rich_description,
      start_time: event.start_time,
      end_time: event.end_time,
      is_cancelled: event.cancelled_at !== null,
      calendar_color: event.calendar_color,
    }));
  },

  getPublicEventById: async (id: string) => {
    const event = await eventsRepository.findPublishedById(publicEventIdSchema.parse(id));
    if (!event) return null;
    return {
      id: event.id,
      name: event.name,
      description: event.description,
      description_format: event.description_format,
      rich_description: event.rich_description,
      start_time: event.start_time,
      end_time: event.end_time,
      is_cancelled: event.cancelled_at !== null,
      calendar_color: event.calendar_color,
    };
  },

  createEvent: async (payload: unknown) => {
    const data = createEventSchema.parse(payload);
    return eventsRepository.create({
      ...data,
      ...resolveCheckInWindow(
        data.check_in_opens_at ?? null,
        data.check_in_closes_at ?? null,
      ),
      publication_status: data.publication_status ?? "published",
    });
  },

  updateEvent: async (id: string, payload: unknown) => {
    const data = updateEventSchema.parse(payload);
    const current = await eventsRepository.findById(id);

    if (!current) {
      throw new EventNotFoundError();
    }

    const hasCheckInWindowChange =
      data.check_in_opens_at !== undefined ||
      data.check_in_closes_at !== undefined;
    const checkInWindow = hasCheckInWindowChange
      ? resolveCheckInWindow(
          data.check_in_opens_at === undefined
            ? current.check_in_opens_at
            : data.check_in_opens_at,
          data.check_in_closes_at === undefined
            ? current.check_in_closes_at
            : data.check_in_closes_at,
        )
      : {};
    const updated = await eventsRepository.updateById(id, {
      ...data,
      ...checkInWindow,
    });

    if (!updated) {
      throw new EventNotFoundError();
    }

    return updated;
  },

  cancelEvent: async (id: string) => {
    const current = await eventsRepository.findById(id);
    if (!current) throw new EventNotFoundError();
    if (current.cancelled_at) throw new EventAlreadyCancelledError();
    const updated = await eventsRepository.cancelById(id, new Date().toISOString());
    if (updated) return updated;
    const latest = await eventsRepository.findById(id);
    if (!latest) throw new EventNotFoundError();
    if (latest.cancelled_at) throw new EventAlreadyCancelledError();
    throw new Error("取消活動更新未完成");
  },

  restoreEvent: async (id: string) => {
    const current = await eventsRepository.findById(id);
    if (!current) throw new EventNotFoundError();
    if (!current.cancelled_at) throw new EventNotCancelledError();
    const updated = await eventsRepository.restoreById(id);
    if (updated) return updated;
    const latest = await eventsRepository.findById(id);
    if (!latest) throw new EventNotFoundError();
    if (!latest.cancelled_at) throw new EventNotCancelledError();
    throw new Error("恢復活動更新未完成");
  },

  deleteEvent: async (id: string) => {
    const [existing, attendanceCount] = await Promise.all([
      eventsRepository.findById(id),
      eventAttendancesRepository.countByEventId(id),
    ]);

    if (!existing) {
      throw new EventNotFoundError();
    }
    if (attendanceCount > 0) throw new EventHasAttendanceRecordsError();

    await eventsRepository.deleteById(id);
  },

  getAttendedCountByUserId: async (userId: string): Promise<number> => {
    return eventAttendancesRepository.countByUserId(userId, COUNTED_STATUSES);
  },

  getAttendedCountByEventId: async (eventId: string): Promise<number> => {
    return eventAttendancesRepository.countByEventId(eventId, COUNTED_STATUSES);
  },

  getAttendedCountsByEventIds: async (eventIds: string[]): Promise<Record<string, number>> => {
    return eventAttendancesRepository.countByEventIds(eventIds, COUNTED_STATUSES);
  },

  getAttendedCountByAcademicYear: async (
    userId: string,
    academicYearId: string,
  ): Promise<number> => {
    return eventAttendancesRepository.countByUserIdAndAcademicYear(
      userId,
      academicYearId,
      COUNTED_STATUSES,
    );
  },

  getAttendedCountByCurrentAcademicYear: async (
    userId: string,
  ): Promise<number> => {
    const currentAcademicYear = await getCurrentAcademicYear();

    if (!currentAcademicYear) {
      return 0;
    }

    return eventAttendancesRepository.countByUserIdAndDateRange(
      userId,
      currentAcademicYear,
      COUNTED_STATUSES,
    );
  },

  getSelfCheckInEventsForUser: async (
    userId: string,
  ): Promise<SelfCheckInEvent[]> => {
    const events = await eventsRepository.findOpenForSelfCheckIn(
      new Date().toISOString(),
    );
    const attendances = await eventAttendancesRepository.findManyByUserIdAndEventIds(
      userId,
      events.map((event) => event.id),
    );
    const attendancesByEventId = new Map(
      attendances.map((attendance) => [attendance.event_id, attendance]),
    );

    return events.map((event) => ({
      event,
      attendance: attendancesByEventId.get(event.id) ?? null,
    }));
  },

  selfCheckIn: async (userId: string, eventId: string) => {
    const [event, isCurrentMember] = await Promise.all([
      eventsRepository.findById(eventId),
      membershipService.isCurrentActiveMember(userId),
    ]);

    if (!event || event.publication_status !== "published") throw new EventNotFoundError();
    if (event.cancelled_at) throw new EventCancelledError();
    if (!isCurrentMember) throw new SelfCheckInMembershipRequiredError();

    const now = new Date();
    const opensAt = event.check_in_opens_at
      ? new Date(event.check_in_opens_at)
      : null;
    const closesAt = event.check_in_closes_at
      ? new Date(event.check_in_closes_at)
      : null;

    if (!opensAt || !closesAt || now < opensAt || now > closesAt) {
      throw new SelfCheckInClosedError();
    }

    try {
      // 由 UNIQUE(event_id, user_id) 裁決重送與同時簽到；先查再寫無法避免競爭，
      // 且每次成功簽到會多一次讀取。23505 仍映射成安全的「已簽到」409。
      return await eventAttendancesRepository.create({
        user_id: userId,
        event_id: eventId,
        status: "present",
        attended_at: now.toISOString(),
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new SelfCheckInAlreadyCompletedError();
      }
      throw error;
    }
  },

  /**
   * 查詢使用者的簽到紀錄（分頁），供個人資料頁「簽到紀錄」使用。
   */
  getAttendancesByUserId: async (
    userId: string,
    options: Omit<FindManyEventAttendancesOptions, "user_id"> = {},
  ) => {
    return eventAttendancesRepository.findMany({
      user_id: userId,
      ...options,
    });
  },

  listAttendancesForAdmin: async (
    eventId: string,
    options: Omit<FindManyEventAttendancesOptions, "event_id" | "user_id"> & { search?: string; userId?: string } = {},
    requireCompleteSearch = false,
  ) => {
    const keyword = options.search?.trim();
    const matchedUserIds = keyword
      ? [...new Set((await Promise.all([
          usersRepository.findIdsBySearch(keyword, requireCompleteSearch),
          userProfilesRepository.findUserIdsBySearch(keyword, requireCompleteSearch),
        ])).flat())]
      : undefined;
    const { userId, ...pagination } = options;
    const result = await eventAttendancesRepository.findMany({
      ...pagination,
      event_id: eventId,
      user_id: userId ? [userId].filter((id) => matchedUserIds?.includes(id) ?? true) : matchedUserIds,
    });
    const userIds = result.data.map((item) => item.user_id);
    const [users, profiles] = await Promise.all([usersRepository.findManyByIds(userIds), userProfilesRepository.findManyByUserIds(userIds)]);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const profilesById = new Map(profiles.map((profile) => [profile.user_id, profile]));
    return {
      ...result,
      data: result.data.flatMap((item) => {
        const user = usersById.get(item.user_id);
        return user ? [{ ...item, user, profile: profilesById.get(user.id) ?? null }] : [];
      }),
    };
  },

  createAttendanceForAdmin: async (eventId: string, input: unknown) => {
    const data = attendanceInputSchema.parse(input);
    const [event, user, existing] = await Promise.all([eventsRepository.findById(eventId), usersRepository.findById(data.user_id), eventAttendancesRepository.findByUserIdAndEventId(data.user_id, eventId)]);
    if (!event) throw new EventNotFoundError();
    if (!user) throw new AttendanceUserNotFoundError();
    if (existing) throw new AttendanceAlreadyExistsError();
    return eventAttendancesRepository.create({ user_id: data.user_id, event_id: eventId, status: data.status, attended_at: data.status === "absent" ? null : data.attended_at ?? new Date().toISOString() });
  },

  updateAttendanceForAdmin: async (eventId: string, attendanceId: EventAttendanceId, input: unknown) => {
    const data = attendanceUpdateSchema.parse(input);
    const current = await eventAttendancesRepository.findById(attendanceId);
    if (!current || current.event_id !== eventId) throw new AttendanceNotFoundError();
    const updated = await eventAttendancesRepository.updateById(attendanceId, { status: data.status, attended_at: data.status === "absent" ? null : data.attended_at ?? current.attended_at ?? new Date().toISOString() });
    if (!updated) throw new AttendanceNotFoundError();
    return updated;
  },

  bulkUpdateAttendancesForAdmin: async (eventId: string, input: unknown) => {
    const data = bulkAttendanceUpdateSchema.parse(input);
    const records = data.records.map((record) => ({
      id: record.id,
      status: record.expected_status,
      attended_at: record.expected_attended_at,
    }));
    const result = data.action === "delete"
      ? await eventAttendancesRepository.deleteManyForEvent(eventId, records)
      : await eventAttendancesRepository.updateManyStatusForEvent(
          eventId,
          records,
          data.status,
        );
    if (result.outcome === "conflict") {
      throw new AttendanceBatchConflictError();
    }
    return { updatedCount: result.updatedCount };
  },

  deleteAttendanceForAdmin: async (eventId: string, attendanceId: EventAttendanceId) => {
    const current = await eventAttendancesRepository.findById(attendanceId);
    if (!current || current.event_id !== eventId) throw new AttendanceNotFoundError();
    await eventAttendancesRepository.deleteById(attendanceId);
  },
};
