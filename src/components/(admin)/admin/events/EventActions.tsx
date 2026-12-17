"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FormFeedback } from "@/components/FormFeedback";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { editableRichContent } from "@/libs/rich-content/content";
import { storedDescription } from "@/libs/rich-content/description";
import { apiClient } from "@/libs/api/client";
import { ApiError } from "@/libs/api/errors";
import { parseTaipeiDateTimeLocal } from "@/utils/date";
import { useToast } from "@/contexts/ToastContext";
import { useHydrated } from "@/hooks/useHydrated";
import { DEFAULT_CALENDAR_COLOR } from "@/utils/calendar-color";
import { EventPreviewModal } from "./EventPreviewModal";
import { Eye } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EventFormFields, createEmptyEventFormValues, type EventFormValues } from "./EventFormFields";
import { generateOccurrences, recurrenceRuleSchema, RECURRENCE_DEFAULT_TIMEZONE, type RecurrenceRule } from "@/services/events/recurrence";

type EventTemplateOption = { id: string; name: string; description: string | null; description_format: "plain_text" | "rich_text_v1"; rich_description: unknown; calendar_color: string | null };
type DuplicateEventInput = Omit<EventTemplateOption, "id">;
type RecurrenceMode = "none" | "daily" | "weekly" | "monthly";
// Shared EventForm initial state intentionally keeps start_time: "" and end_time: "" for template and duplicate flows.

const emptyFormValues = createEmptyEventFormValues;

function templateFields(template?: DuplicateEventInput) {
  return {
    name: template?.name ?? "",
    description: template ? editableRichContent(storedDescription(template)) : editableRichContent(),
    calendar_color: template?.calendar_color ?? DEFAULT_CALENDAR_COLOR,
  };
}

export function EventActions({ templates: initialTemplates = [], initialTemplateId, initialDate, duplicateEvent, autoOpen = false, returnHref = "/admin/events" }: { templates?: EventTemplateOption[]; initialTemplateId?: string; initialDate?: string; duplicateEvent?: DuplicateEventInput | null; autoOpen?: boolean; returnHref?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const isHydrated = useHydrated();
  const selectedInitialTemplate = initialTemplates.find((template) => template.id === initialTemplateId);
  const datePrefill = initialDate ? { start_time: `${initialDate}T09:00`, end_time: `${initialDate}T10:00` } : {};
  const initialValues = duplicateEvent
    ? { ...emptyFormValues(), ...templateFields(duplicateEvent), name: `${duplicateEvent.name}（複製）` }
    : { ...emptyFormValues(), ...datePrefill, ...templateFields(selectedInitialTemplate) };
  const [open, setOpen] = useState(autoOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<EventFormValues>(initialValues);
  const [submitMode, setSubmitMode] = useState<"published" | "draft">(duplicateEvent ? "draft" : "published");
  const [previewOpen, setPreviewOpen] = useState(false);
  const templates = initialTemplates;
  const [selectedTemplateId, setSelectedTemplateId] = useState(duplicateEvent ? "" : selectedInitialTemplate?.id ?? "");
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  const [recurrenceMode, setRecurrenceMode] = useState<RecurrenceMode>("none");
  const [recurrenceInterval, setRecurrenceInterval] = useState(1);
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([]);
  const [recurrenceEndMode, setRecurrenceEndMode] = useState<"until" | "count">("count");
  const [recurrenceUntil, setRecurrenceUntil] = useState("");
  const [recurrenceCount, setRecurrenceCount] = useState(4);
  const timezone = RECURRENCE_DEFAULT_TIMEZONE;
  const requestKeys = useRef(new Map<string, string>());
  const submitting = useRef(false);

  const recurrenceRule = useMemo<RecurrenceRule | null>(() => {
    if (recurrenceMode === "none") return null;
    return {
      frequency: recurrenceMode,
      interval: recurrenceInterval,
      ...(recurrenceMode === "weekly" ? { byWeekday: selectedWeekdays } : {}),
      ...(recurrenceEndMode === "until" ? { until: recurrenceUntil } : { count: recurrenceCount }),
    } as RecurrenceRule;
  }, [recurrenceMode, recurrenceInterval, selectedWeekdays, recurrenceEndMode, recurrenceUntil, recurrenceCount]);

  const recurrencePreview = useMemo(() => {
    if (!recurrenceRule || !values.start_time || !values.end_time) return null;
    try {
      const [startDate, startTime] = values.start_time.split("T");
      const [endDate, endTime] = values.end_time.split("T");
      const occurrences = generateOccurrences({ startDate, endDate, startTime, endTime, timezone, recurrenceRule: recurrenceRuleSchema.parse(recurrenceRule) });
      return { occurrences, error: null };
    } catch (caught) {
      return { occurrences: [], error: caught instanceof Error ? caught.message : "重複設定尚未完成" };
    }
  }, [recurrenceRule, values.start_time, values.end_time, timezone]);

  const openCreateDialog = () => {
    setSelectedTemplateId(duplicateEvent ? "" : selectedInitialTemplate?.id ?? "");
    setPendingTemplateId(null);
    setValues(initialValues);
    setEditorVersion((value) => value + 1);
    setSubmitMode(duplicateEvent ? "draft" : "published");
    setRecurrenceMode("none"); setRecurrenceInterval(1); setSelectedWeekdays([]); setRecurrenceEndMode("count"); setRecurrenceUntil(""); setRecurrenceCount(4);
    setError(null);
    setOpen(true);
  };

  const applyTemplate = (id: string) => {
    const fields = templateFields(templates.find((item) => item.id === id));
    setSelectedTemplateId(id);
    setPendingTemplateId(null);
    setValues((current) => ({ ...current, ...fields }));
    setEditorVersion((value) => value + 1);
  };

  const chooseTemplate = (id: string) => {
    const current = templateFields(templates.find((item) => item.id === selectedTemplateId));
    const replacesEdits = values.name !== current.name || values.calendar_color !== current.calendar_color ||
      JSON.stringify(values.description) !== JSON.stringify(current.description);
    if (replacesEdits) setPendingTemplateId(id);
    else applyTemplate(id);
  };

  const closeCreateDialog = () => {
    if (busy) return;

    setError(null);
    setOpen(false);
    if (autoOpen) router.replace(returnHref, { scroll: false });
  };


  const createEvent = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const mode = submitter?.getAttribute("value") === "published" ? "published" : "draft";
    submitting.current = true;
    setSubmitMode(mode);
    setBusy(true);
    setError(null);

    try {
      const [startDate, startTime] = values.start_time.split("T");
      const [endDate, endTime] = values.end_time.split("T");
      const checkInOpensAt = values.selfCheckInEnabled ? parseTaipeiDateTimeLocal(values.check_in_opens_at) : null;
      const checkInClosesAt = values.selfCheckInEnabled ? parseTaipeiDateTimeLocal(values.check_in_closes_at) : null;
      if (values.selfCheckInEnabled && (!checkInOpensAt || !checkInClosesAt || checkInOpensAt >= checkInClosesAt)) {
        throw new Error("請設定有效的簽到時間，結束時間須晚於開始時間。");
      }

      let successMessage: string;
      if (recurrenceRule) {
        const body = {
          name: values.name,
          description: typeof values.description === "string" ? values.description : null,
          description_format: "rich_text_v1",
          rich_description: values.description,
          startDate, endDate, startTime, endTime, timezone,
          recurrenceRule,
          publicationStatus: mode,
          calendarColor: values.calendar_color,
          checkInOpensAt,
          checkInClosesAt,
        };
        const fingerprint = JSON.stringify(body);
        const idempotencyKey = requestKeys.current.get(fingerprint) ?? crypto.randomUUID();
        requestKeys.current.set(fingerprint, idempotencyKey);
        const { data } = await apiClient<{ data: { occurrence_count: number } }>("/api/admin/event-series", {
          method: "POST",
          body: { ...body, idempotencyKey },
        });
        successMessage = mode === "published"
          ? `已發布系列活動，共 ${data.occurrence_count} 場`
          : `已儲存系列活動草稿，共 ${data.occurrence_count} 場`;
      } else {
        await apiClient("/api/admin/events", {
          method: "POST",
          body: {
            name: values.name,
            description_format: "rich_text_v1",
            rich_description: values.description,
            start_time: parseTaipeiDateTimeLocal(values.start_time),
            end_time: parseTaipeiDateTimeLocal(values.end_time),
            publication_status: mode,
            calendar_color: values.calendar_color,
            check_in_opens_at: checkInOpensAt,
            check_in_closes_at: checkInClosesAt,
          },
        });
        successMessage = mode === "published" ? "活動已發布" : "活動草稿已儲存";
      }
      requestKeys.current.clear();
      setOpen(false);
      showToast("success", successMessage);
      window.dispatchEvent(new Event("admin-events-updated"));
      if (autoOpen) router.replace(returnHref, { scroll: false });
      router.refresh();
    } catch (caught) {
      const scheduleErrors = caught instanceof ApiError ? caught.errors?.recurrenceRule : null;
      setError(Array.isArray(scheduleErrors) && typeof scheduleErrors[0] === "string"
        ? scheduleErrors[0]
        : caught instanceof Error ? caught.message : "新增活動失敗，請稍後再試。");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!isHydrated} aria-busy={!isHydrated || undefined} onClick={openCreateDialog}>新增活動</Button>
        <ButtonLink href="/admin/events/templates" variant="outline">活動範本</ButtonLink>
      </div>

      <Modal size="lg" open={open} onClose={closeCreateDialog} title="新增活動" headerActions={<Button type="button" variant="outline" size="sm" className="shrink-0" aria-label="活動預覽" disabled={busy} onClick={() => setPreviewOpen(true)}><Eye aria-hidden="true" className="size-4" />活動預覽</Button>}>
        <form method="post" onSubmit={createEvent} className="space-y-4">
          {templates.length ? (
            <Field label="套用活動範本" htmlFor="event-template" hintPlacement="below"
              hint="帶入活動名稱、說明和顏色，保留活動時間、簽到與重複設定。">
              <Select id="event-template" aria-describedby="event-template-hint" className="w-full"
                value={selectedTemplateId} onChange={(event) => chooseTemplate(event.target.value)} disabled={busy}>
                <option value="">不套用範本</option>
                {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </Select>
            </Field>
          ) : null}
          {EventFormFields({ values, onChange: (patch) => setValues((current) => ({ ...current, ...patch })), disabled: busy, editorKey: `event-description-${editorVersion}` })}
          <section className="space-y-3 rounded-lg border border-(--border-default) p-3" aria-labelledby="event-recurrence-heading">
            <h3 id="event-recurrence-heading" className="font-semibold">重複設定</h3>
            <select aria-label="重複頻率" className="w-full rounded-lg border border-(--border-default) bg-(--surface-default) p-2" value={recurrenceMode} onChange={(event) => { const next = event.target.value as RecurrenceMode; setRecurrenceMode(next); if (next === "weekly" && selectedWeekdays.length === 0 && values.start_time) setSelectedWeekdays([new Date(`${values.start_time.split("T")[0]}T00:00:00Z`).getUTCDay()]); }} disabled={busy}>
              <option value="none">不重複</option><option value="daily">每天</option><option value="weekly">每週</option><option value="monthly">每月</option>
            </select>
            {recurrenceMode !== "none" ? <>
              <label className="block text-sm">每隔 <Input type="number" min={1} max={365} value={recurrenceInterval} onChange={(event) => setRecurrenceInterval(Number(event.target.value))} className="mx-1 inline-block w-20" disabled={busy} /> 個週期</label>
              {recurrenceMode === "weekly" ? <fieldset><legend className="text-sm font-medium">重複星期</legend><div className="mt-2 grid grid-cols-7 gap-1">{["日","一","二","三","四","五","六"].map((label, day) => <label key={day} className="text-center text-xs"><input type="checkbox" className="sr-only peer" checked={selectedWeekdays.includes(day)} onChange={() => setSelectedWeekdays((current) => current.includes(day) ? current.filter((value) => value !== day) : [...current, day])} disabled={busy} /><span className="block min-h-11 rounded-lg border p-3 peer-checked:bg-(--interactive-primary) peer-checked:text-white">{label}</span></label>)}</div></fieldset> : null}
              <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2">
                <legend className="mb-2 text-sm font-medium">重複結束條件</legend>
                <div className="min-w-0 space-y-1">
                  <label className="flex min-h-8 items-center gap-2 text-sm"><input type="radio" name="recurrence-end" checked={recurrenceEndMode === "count"} onChange={() => setRecurrenceEndMode("count")} disabled={busy} /> 重複次數</label>
                  <Input type="number" aria-label="場次數量" min={1} max={200} value={recurrenceCount} onChange={(event) => setRecurrenceCount(Number(event.target.value))} className="w-full min-w-0" disabled={busy || recurrenceEndMode !== "count"} />
                </div>
                <div className="min-w-0 space-y-1">
                  <label className="flex min-h-8 items-center gap-2 text-sm"><input type="radio" name="recurrence-end" checked={recurrenceEndMode === "until"} onChange={() => setRecurrenceEndMode("until")} disabled={busy} /> 直到日期</label>
                  <Input type="date" aria-label="重複截止日期" value={recurrenceUntil} onChange={(event) => setRecurrenceUntil(event.target.value)} className="w-full min-w-0" disabled={busy || recurrenceEndMode !== "until"} />
                </div>
              </fieldset>
              {values.selfCheckInEnabled ? <p className="text-sm text-(--text-secondary)">各場次的簽到時段會依活動日期順延。</p> : null}
              {recurrencePreview ? <div role="status" className="space-y-1 text-sm text-(--text-secondary)">
                {recurrencePreview.error ?? (recurrencePreview.occurrences.length ? <>
                  <p>預計建立 {recurrencePreview.occurrences.length} 場</p>
                  <ul className="flex flex-wrap gap-x-3 gap-y-1">
                    {recurrencePreview.occurrences.slice(0, 5).map((item) => <li key={item.recurrenceInstanceKey}>{item.originalStartTime.slice(0, 10)}</li>)}
                    {recurrencePreview.occurrences.length > 5 ? <li>等 {recurrencePreview.occurrences.length} 場</li> : null}
                  </ul>
                </> : "指定範圍內沒有符合設定的日期。")}
              </div> : null}
            </> : null}
          </section>
          <FormFeedback error={error} />
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <Button type="button" variant="outline" disabled={busy} onClick={closeCreateDialog}>
              取消
            </Button>
            <Button type="submit" value="draft" variant="outline" disabled={busy} isLoading={busy && submitMode === "draft"}>
              儲存草稿
            </Button>
            <Button type="submit" value="published" disabled={busy} isLoading={busy && submitMode === "published"}>
              建立並發布
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={pendingTemplateId !== null} onClose={() => setPendingTemplateId(null)}
        onConfirm={() => { if (pendingTemplateId !== null) applyTemplate(pendingTemplateId); }}
        title="更換活動內容？" description={<>
          <span className="block">名稱、說明與顏色會被更換。</span>
          <span className="block">時間、簽到與重複設定會保留。</span>
        </>}
        confirmLabel="更換內容" confirmVariant="primary" size="sm" />
      <EventPreviewModal open={previewOpen} onClose={() => setPreviewOpen(false)} name={values.name} start={values.start_time} end={values.end_time} color={values.calendar_color} description={values.description} />
    </>
  );
}
