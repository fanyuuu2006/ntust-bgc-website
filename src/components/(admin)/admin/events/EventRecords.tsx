"use client";

import { buildAdminReturnHref } from "@/utils/admin-return";
import { AdminListSection } from "@/components/(admin)/admin/AdminListSection";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FormFeedback } from "@/components/FormFeedback";
import { Modal } from "@/components/Modal";
import { QueryEmptyState } from "@/components/query/QueryEmptyState";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { RichContentPreview } from "@/components/RichContentPreview";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import dynamic from "next/dynamic";
import { editableRichContent, readRichContent } from "@/libs/rich-content/content";
import { storedDescription } from "@/libs/rich-content/description";
import { apiClient } from "@/libs/api/client";
import type { Event } from "@/types/database";
import {
  formatAdminDateTime,
  parseTaipeiDateTimeLocal,
} from "@/utils/date";
import { EventStatusBadge } from "./EventStatusBadge";
import { Badge } from "@/components/ui/Badge";
import { EventMoreMenu } from "./EventMoreMenu";
import { useToast } from "@/contexts/ToastContext";

// Editor runtime 僅供管理端編輯，不帶入伺服器渲染的閱讀頁面。
const RichTextEditor = dynamic(() => import("@/components/RichTextEditor").then((module) => module.RichTextEditor), { ssr: false });

type EventFormValues = {
  name: string;
  description: unknown;
  start_time: string;
  end_time: string;
  selfCheckInEnabled: boolean;
  check_in_opens_at: string;
  check_in_closes_at: string;
};

export function EventRecords({ events, attendedCounts, hasQuery = false, returnTo = "/admin/events" }: { events: Event[]; attendedCounts: Record<string, number>; hasQuery?: boolean; returnTo?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [selectedEvent, setSelectedEvent] = useState<{ event: Event; action: "edit" | "delete" } | null>(null);
  const [values, setValues] = useState<EventFormValues>({
    name: "",
    description: editableRichContent(),
    start_time: "",
    end_time: "",
    selfCheckInEnabled: false,
    check_in_opens_at: "",
    check_in_closes_at: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [templateEvent, setTemplateEvent] = useState<Event | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  const editingEvent = selectedEvent?.action === "edit" ? selectedEvent.event : null;
  const unsupportedDescription = !!editingEvent?.description_format && editingEvent.description_format !== "plain_text" && !readRichContent(storedDescription(editingEvent));
  const deletingEvent = selectedEvent?.action === "delete" ? selectedEvent.event : null;

  const closeEditDialog = () => {
    if (isSaving) return;

    setSelectedEvent(null);
    setEditError(null);
  };

  const openDeleteDialog = (event: Event) => {
    setSelectedEvent({ event, action: "delete" });
    setDeleteError(null);
  };

  const closeDeleteDialog = () => {
    if (isDeleting) return;

    setSelectedEvent(null);
    setDeleteError(null);
  };

  const saveEvent = async (formEvent: React.FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!editingEvent) return;
    if (unsupportedDescription) { setEditError("此描述格式暫不支援編輯，原始資料不會被覆寫。"); return; }

    setIsSaving(true);
    setEditError(null);

    try {
      await apiClient(`/api/admin/events/${editingEvent.id}`, {
        method: "PATCH",
        body: {
          name: values.name,
          description_format: "rich_text_v1",
          rich_description: values.description,
          start_time: parseTaipeiDateTimeLocal(values.start_time),
          end_time: parseTaipeiDateTimeLocal(values.end_time),
          check_in_opens_at: values.selfCheckInEnabled
            ? parseTaipeiDateTimeLocal(values.check_in_opens_at)
            : null,
          check_in_closes_at: values.selfCheckInEnabled
            ? parseTaipeiDateTimeLocal(values.check_in_closes_at)
            : null,
        },
      });
      setSelectedEvent(null);
      showToast("success", "活動已更新");
      router.refresh();
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : "更新活動失敗，請稍後再試。");
    } finally {
      setIsSaving(false);
    }
  };

  const removeEvent = async () => {
    if (!deletingEvent) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await apiClient(`/api/admin/events/${deletingEvent.id}`, { method: "DELETE" });
      setSelectedEvent(null);
      showToast("success", "活動已刪除");
      router.refresh();
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : "刪除活動失敗，請稍後再試。");
    } finally {
      setIsDeleting(false);
    }
  };

  const saveAsTemplate = async () => {
    if (!templateEvent || !templateName.trim()) return;
    setIsSavingTemplate(true);
    try {
      await apiClient("/api/admin/event-templates", { method: "POST", body: { name: templateName.trim(), description: templateEvent.description, description_format: templateEvent.description_format, rich_description: templateEvent.rich_description, calendar_color: templateEvent.calendar_color } });
      setTemplateEvent(null); setTemplateName(""); showToast("success", "活動範本已建立");
    } catch (caught) { showToast("error", caught instanceof Error ? caught.message : "建立活動範本失敗"); } finally { setIsSavingTemplate(false); }
  };

  const openSaveAsTemplate = (event: Event) => {
    setTemplateEvent(event);
    setTemplateName(event.name);
  };


  if (!events.length) {
    return hasQuery ? (
      <QueryEmptyState
        title="找不到符合條件的活動"
        description="請調整搜尋或篩選條件後再試。"
        clearHref="/admin/events"
      />
    ) : (
      <EmptyState title="目前沒有活動" description="可由上方按鈕新增活動。" />
    );
  }

  return (
    <>
      <AdminListSection scrollLabel="活動資料表捲動區" className="hidden lg:block">
        <Table aria-label="活動" className="min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead>活動</TableHead>
              <TableHead>開始時間</TableHead>
              <TableHead>結束時間</TableHead>
              <TableHead>狀態</TableHead>
              <TableHead>簽到數</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="min-w-64">
                  <Link className="wrap-anywhere font-medium hover:underline" href={buildAdminReturnHref(`/admin/events/${event.id}`, returnTo, "/admin/events")}>
                    <span className="inline-flex flex-wrap items-center gap-2">{event.name}{event.series_id ? <Badge tone="info">系列</Badge> : null}</span>
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatAdminDateTime(event.start_time)}</TableCell>
                <TableCell className="whitespace-nowrap">{formatAdminDateTime(event.end_time)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  <EventStatusBadge event={event} />
                </TableCell>
                <TableCell className="whitespace-nowrap">{attendedCounts[event.id] ?? 0}</TableCell>
              <TableCell className="whitespace-nowrap">
                  <EventRowActions event={event} onDelete={openDeleteDialog} onSaveAsTemplate={openSaveAsTemplate} returnTo={returnTo} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </AdminListSection>

      <div className="grid gap-2.5 lg:hidden">
        {events.map((event) => (
          <Card key={event.id} className="w-full min-w-0 max-w-full p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Link className="block wrap-anywhere font-semibold" href={buildAdminReturnHref(`/admin/events/${event.id}`, returnTo, "/admin/events")}>
                  <span className="inline-flex flex-wrap items-center gap-2">{event.name}{event.series_id ? <Badge tone="info">系列</Badge> : null}</span>
                </Link>
                <p className="text-sm text-(--muted)">
                  {formatAdminDateTime(event.start_time)} 至 {formatAdminDateTime(event.end_time)}
                </p>
              </div>
              <span className="shrink-0">
                <EventStatusBadge event={event} />
              </span>
            </div>
            <p className="mt-2 text-sm text-(--muted)">簽到數：{attendedCounts[event.id] ?? 0}</p>
            <div className="mt-3 flex gap-2">
              <EventRowActions event={event} onDelete={openDeleteDialog} onSaveAsTemplate={openSaveAsTemplate} returnTo={returnTo} />
            </div>
          </Card>
        ))}
      </div>

      <Modal size="lg" open={editingEvent !== null} onClose={closeEditDialog} title="編輯活動">
        <form onSubmit={saveEvent} className="space-y-4">
          <Field label="活動名稱" htmlFor="event-name" required>
            <Input
              id="event-name"
              className="w-full"
              required
              value={values.name}
              disabled={isSaving}
              onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            />
          </Field>
          <Field label="活動說明" htmlFor="event-description" action={<RichContentPreview value={values.description} title={values.name} label="活動說明預覽" />}>
            {editingEvent ? <RichTextEditor key={editingEvent.id} id="event-description" label="活動說明" initialContent={editableRichContent(storedDescription(editingEvent ?? undefined))} onChange={(description) => setValues((current) => ({ ...current, description }))} disabled={isSaving || unsupportedDescription} /> : null}
            <p className="text-xs text-(--text-muted)">{unsupportedDescription ? "此描述格式暫不支援編輯，原始資料不會被覆寫。" : "可留空；格式化內容最多 20,000 字元。"}</p>
          </Field>
          <Field label="開始時間" htmlFor="event-start-time" required>
            <Input
              id="event-start-time"
              className="w-full"
              required
              type="datetime-local"
              value={values.start_time}
              disabled={isSaving}
              onChange={(event) => setValues((current) => ({ ...current, start_time: event.target.value }))}
            />
          </Field>
          <Field label="結束時間" htmlFor="event-end-time" required>
            <Input
              id="event-end-time"
              className="w-full"
              required
              type="datetime-local"
              value={values.end_time}
              disabled={isSaving}
              onChange={(event) => setValues((current) => ({ ...current, end_time: event.target.value }))}
            />
          </Field>
          <div className="rounded-lg border border-(--border-default) p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={values.selfCheckInEnabled}
                disabled={isSaving}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    selfCheckInEnabled: event.target.checked,
                    check_in_opens_at: event.target.checked
                      ? current.check_in_opens_at || current.start_time
                      : "",
                    check_in_closes_at: event.target.checked
                      ? current.check_in_closes_at || current.end_time
                      : "",
                  }))
                }
              />
              開放社員自助簽到
            </label>
            {values.selfCheckInEnabled ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="簽到開始" htmlFor="edit-event-check-in-opens-at" required>
                  <Input
                    id="edit-event-check-in-opens-at"
                    className="w-full"
                    required
                    type="datetime-local"
                    value={values.check_in_opens_at}
                    disabled={isSaving}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        check_in_opens_at: event.target.value,
                      }))
                    }
                  />
                </Field>
                <Field label="簽到截止" htmlFor="edit-event-check-in-closes-at" required>
                  <Input
                    id="edit-event-check-in-closes-at"
                    className="w-full"
                    required
                    type="datetime-local"
                    value={values.check_in_closes_at}
                    disabled={isSaving}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        check_in_closes_at: event.target.value,
                      }))
                    }
                  />
                </Field>
              </div>
            ) : null}
          </div>
          <FormFeedback error={editError} />
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={isSaving} onClick={closeEditDialog}>
              取消
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {isSaving ? "儲存中…" : "儲存"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deletingEvent !== null}
        onClose={closeDeleteDialog}
        onConfirm={removeEvent}
        isSubmitting={isDeleting}
        title="刪除活動"
        description={
          deletingEvent
            ? `確定要刪除「${deletingEvent.name}」嗎？${deleteError ? ` ${deleteError}` : ""}`
            : ""
        }
      />
      <Modal open={templateEvent !== null} onClose={() => { if (!isSavingTemplate) setTemplateEvent(null); }} title="儲存為範本">
        <div className="space-y-4">
          <p className="text-sm text-(--text-secondary)">保留活動內容與行事曆顏色，不會複製日期、狀態或簽到資料。</p>
          <Field label="範本名稱" htmlFor="event-template-name" required><Input id="event-template-name" value={templateName} onChange={(event) => setTemplateName(event.target.value)} disabled={isSavingTemplate} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setTemplateEvent(null)} disabled={isSavingTemplate}>取消</Button><Button type="button" onClick={saveAsTemplate} disabled={isSavingTemplate || !templateName.trim()} isLoading={isSavingTemplate}>儲存</Button></div>
        </div>
      </Modal>
    </>
  );
}

function EventRowActions({
  event,
  onDelete,
  onSaveAsTemplate,
  returnTo,
}: {
  event: Event;
  onDelete: (event: Event) => void;
  onSaveAsTemplate: (event: Event) => void;
  returnTo: string;
}) {
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <ButtonLink href={buildAdminReturnHref(`/admin/events/${event.id}/attendances`, returnTo, "/admin/events")} size="sm" variant="primary">
        簽到管理
      </ButtonLink>
      <ButtonLink href={buildAdminReturnHref(`/admin/events/${event.id}/edit`, returnTo, "/admin/events")} size="sm" variant="outline">編輯</ButtonLink>
      <EventMoreMenu event={event} onDelete={onDelete} onSaveAsTemplate={onSaveAsTemplate} />
    </div>
  );
}
