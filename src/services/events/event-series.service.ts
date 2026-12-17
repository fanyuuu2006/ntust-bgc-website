import "server-only";

import { createHash } from "node:crypto";
import { eventSeriesRepository } from "@/repositories/event-series.repository";
import { createEventSeriesSchema, type CreateEventSeriesInput } from "./event-series.schema";
import { generateOccurrences, occurrenceCheckInTime } from "./recurrence";
import { ZodError } from "zod";

function canonicalize(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
    : item);
}

function requestHash(data: CreateEventSeriesInput): string {
  const payload = Object.fromEntries(
    Object.entries(data).filter(([key]) => key !== "idempotencyKey"),
  );
  return createHash("sha256").update(canonicalize(payload)).digest("hex");
}

export const eventSeriesService = {
  create: async (actorId: string, payload: unknown) => {
    const data = createEventSeriesSchema.parse(payload);
    const occurrences = resolveSchedule(data);
    return eventSeriesRepository.createWithOccurrences({
      actorId,
      idempotencyKey: data.idempotencyKey,
      requestHash: requestHash(data),
      series: {
        name: data.name,
        timezone: data.timezone,
        recurrence_rule: data.recurrenceRule,
        starts_at: occurrences[0].start_time,
        ends_at: occurrences.at(-1)?.end_time ?? null,
        occurrence_count: occurrences.length,
      },
      occurrences,
    });
  },

  getById: async (id: string) => {
    const series = await eventSeriesRepository.findById(id);
    if (!series) return null;
    return { series, occurrences: await eventSeriesRepository.findOccurrences(id) };
  },
};

function resolveSchedule(data: CreateEventSeriesInput) {
  try {
    const generated = generateOccurrences(data);
    if (!generated.length) throw new Error("指定範圍內沒有符合重複設定的日期");
    if (Boolean(data.checkInOpensAt) !== Boolean(data.checkInClosesAt)) {
      throw new Error("請同時設定簽到開始及結束時間");
    }
    return generated.map((occurrence) => {
      const opensAt = occurrenceCheckInTime(data.startDate, occurrence, data.checkInOpensAt);
      const closesAt = occurrenceCheckInTime(data.startDate, occurrence, data.checkInClosesAt);
      if (opensAt && closesAt && opensAt >= closesAt) throw new Error("簽到結束時間須晚於開始時間");
      return {
        name: data.name,
        description: data.description ?? null,
        description_format: data.description_format ?? "plain_text",
        rich_description: data.rich_description ?? null,
        start_time: occurrence.startTime,
        end_time: occurrence.endTime,
        check_in_opens_at: opensAt,
        check_in_closes_at: closesAt,
        publication_status: data.publicationStatus ?? "draft",
        calendar_color: data.calendarColor ?? null,
        recurrence_instance_key: occurrence.recurrenceInstanceKey,
        original_start_time: occurrence.startTime,
      };
    });
  } catch (error) {
    throw new ZodError([{ code: "custom", path: ["recurrenceRule"], message: error instanceof Error ? error.message : "無法產生活動時段" }]);
  }
}
