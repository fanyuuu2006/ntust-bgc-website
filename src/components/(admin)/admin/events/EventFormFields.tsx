"use client";

import dynamic from "next/dynamic";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { RichContentPreview } from "@/components/RichContentPreview";
import { editableRichContent, type RichContent } from "@/libs/rich-content/content";
import { storedDescription } from "@/libs/rich-content/description";
import { DEFAULT_CALENDAR_COLOR } from "@/utils/calendar-color";
import { EventColorPicker } from "./EventColorPicker";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor").then((module) => module.RichTextEditor), { ssr: false });

export type EventFormValues = {
  name: string;
  description: unknown;
  start_time: string;
  end_time: string;
  selfCheckInEnabled: boolean;
  check_in_opens_at: string;
  check_in_closes_at: string;
  calendar_color: string;
};

export const createEmptyEventFormValues = (): EventFormValues => ({
  name: "", description: editableRichContent(), start_time: "", end_time: "",
  selfCheckInEnabled: false, check_in_opens_at: "", check_in_closes_at: "", calendar_color: DEFAULT_CALENDAR_COLOR,
});

export function EventFormFields({ values, onChange, disabled = false, editorKey = "event-form", idPrefix = "event" }: { values: EventFormValues; onChange: (patch: Partial<EventFormValues>) => void; disabled?: boolean; editorKey?: string; idPrefix?: string }) {
  const updateCheckIn = (enabled: boolean) => onChange({ selfCheckInEnabled: enabled, check_in_opens_at: enabled ? values.check_in_opens_at || values.start_time : "", check_in_closes_at: enabled ? values.check_in_closes_at || values.end_time : "" });
  return <>
    <Field label="活動名稱" htmlFor={`${idPrefix}-name`} required><Input id={`${idPrefix}-name`} className="w-full" required value={values.name} disabled={disabled} onChange={(event) => onChange({ name: event.target.value })} /></Field>
    <Field label="活動說明" htmlFor={`${idPrefix}-description`} action={<RichContentPreview value={values.description} title={values.name} label="活動說明預覽" />}>
      <RichTextEditor key={editorKey} id={`${idPrefix}-description`} label="活動說明" initialContent={editableRichContent(storedDescription({ description: typeof values.description === "string" ? values.description : "", description_format: "rich_text_v1", rich_description: values.description }))} onChange={(description) => onChange({ description: description as RichContent })} disabled={disabled} />
    </Field>
    <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
      <legend className="mb-2 text-sm font-medium text-(--text-secondary)">活動時段（臺北時間）</legend>
      <Field label="開始時間" htmlFor={`${idPrefix}-start-time`} required><Input id={`${idPrefix}-start-time`} type="datetime-local" className="w-full min-w-0" required value={values.start_time} disabled={disabled} onChange={(event) => onChange({ start_time: event.target.value })} /></Field>
      <Field label="結束時間" htmlFor={`${idPrefix}-end-time`} required><Input id={`${idPrefix}-end-time`} type="datetime-local" className="w-full min-w-0" required value={values.end_time} disabled={disabled} onChange={(event) => onChange({ end_time: event.target.value })} /></Field>
    </fieldset>
    <Field label="行事曆顏色" htmlFor={`${idPrefix}-calendar-color`}><EventColorPicker id={`${idPrefix}-calendar-color`} value={values.calendar_color} onChange={(calendar_color) => onChange({ calendar_color: calendar_color ?? DEFAULT_CALENDAR_COLOR })} disabled={disabled} /></Field>
    <div className="rounded-lg border border-(--border-default) p-3"><label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={values.selfCheckInEnabled} disabled={disabled} onChange={(event) => updateCheckIn(event.target.checked)} />開放社員自助簽到</label>{values.selfCheckInEnabled ? <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="簽到開始" htmlFor={`${idPrefix}-check-in-open`} required><Input id={`${idPrefix}-check-in-open`} type="datetime-local" className="w-full" required value={values.check_in_opens_at} disabled={disabled} onChange={(event) => onChange({ check_in_opens_at: event.target.value })} /></Field><Field label="簽到截止" htmlFor={`${idPrefix}-check-in-close`} required><Input id={`${idPrefix}-check-in-close`} type="datetime-local" className="w-full" required value={values.check_in_closes_at} disabled={disabled} onChange={(event) => onChange({ check_in_closes_at: event.target.value })} /></Field></div> : null}</div>
  </>;
}
