import type { RecurrenceRule } from "@/services/events/recurrence";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

/** 將儲存的 recurrence rule 轉成管理員可理解的簡短摘要。 */
export function formatRecurrenceSummary(rule: RecurrenceRule): string {
  const interval = rule.interval === 1 ? "" : `每隔${rule.interval}`;
  if (rule.frequency === "daily") return `${interval || "每天"}${interval ? "天" : ""}`;
  if (rule.frequency === "weekly") {
    const days = (rule.byWeekday?.length ? rule.byWeekday : []).map((day) => `週${WEEKDAYS[day]}`).join("、");
    return interval ? `每隔${rule.interval}週${days}` : `每${days}`;
  }
  return interval ? `每隔${rule.interval}個月 ${rule.byWeekday?.length ? rule.byWeekday.join("、") : "指定日期"}` : `每月 ${rule.byWeekday?.length ? rule.byWeekday.join("、") : "指定日期"}`;
}

export function formatRecurrenceEnding(rule: RecurrenceRule): string {
  if (rule.count !== undefined) return `共 ${rule.count} 場`;
  return rule.until ? `至 ${rule.until}` : "";
}
