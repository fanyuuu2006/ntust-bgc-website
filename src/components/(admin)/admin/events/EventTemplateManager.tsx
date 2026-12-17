"use client";

import dynamic from "next/dynamic";
import { MoreHorizontal } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/libs/api/client";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FormFeedback } from "@/components/FormFeedback";
import { RichContentPreview } from "@/components/RichContentPreview";
import { useToast } from "@/contexts/ToastContext";
import { editableRichContent, hasRichContentImage, plainTextFromRichContent, type RichContent } from "@/libs/rich-content/content";
import { storedDescription } from "@/libs/rich-content/description";
import { EventColorPicker } from "./EventColorPicker";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor").then((module) => module.RichTextEditor), { ssr: false });

export type EventTemplateRecord = { id: string; name: string; description: string | null; description_format: "plain_text" | "rich_text_v1"; rich_description: unknown; calendar_color: string | null };
const TEMPLATE_NAME_MAX_LENGTH = 100;

function copyName(name: string) {
  const suffix = "（複製）";
  const trimmed = name.slice(0, TEMPLATE_NAME_MAX_LENGTH - suffix.length).replace(/[\uD800-\uDBFF]$/, "").trimEnd();
  return trimmed + suffix;
}

function TemplateMoreMenu({ onEdit, onDuplicate, onDelete, disabled }: { onEdit: () => void; onDuplicate: () => void; onDelete: () => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  function choose(action: () => void) {
    setOpen(false);
    triggerRef.current?.focus();
    action();
  }

  return (
    <div className="relative"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <Button ref={triggerRef} type="button" variant="outline" size="sm" iconOnly aria-label="更多範本操作" aria-expanded={open} aria-controls={open ? menuId : undefined} disabled={disabled} onClick={() => setOpen((value) => !value)}>
        <MoreHorizontal aria-hidden="true" className="size-4" />
      </Button>
      {open ? <div id={menuId} className="absolute right-0 z-20 mt-2 min-w-40 space-y-1 rounded-lg border border-(--border-default) bg-(--surface-default) p-2 shadow-(--shadow-card)">
        <Button type="button" variant="ghost" className="w-full justify-start" onClick={() => choose(onEdit)}>編輯</Button>
        <Button type="button" variant="ghost" className="w-full justify-start" onClick={() => choose(onDuplicate)}>複製範本</Button>
        <Button type="button" variant="danger" className="w-full justify-start" onClick={() => choose(onDelete)}>刪除</Button>
      </div> : null}
    </div>
  );
}

export function EventTemplateManager({ templates, initialCreate = false }: { templates: EventTemplateRecord[]; initialCreate?: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<EventTemplateRecord | null>(null);
  const [description, setDescription] = useState<RichContent>(() => editableRichContent());
  const [descriptionChanged, setDescriptionChanged] = useState(false);
  const [calendarColor, setCalendarColor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EventTemplateRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(initialCreate);
  const [formError, setFormError] = useState<string | null>(null);
  const submitting = useRef(false);

  function closeEditor() {
    setEditing(null);
    setName("");
    setDescription(editableRichContent());
    setDescriptionChanged(false);
    setCalendarColor(null);
    setFormError(null);
    setCreateOpen(false);
    if (createOpen) router.replace("/admin/events/templates", { scroll: false });
  }

  async function mutate(path: string, method: string, success: string, after: () => void, body?: unknown) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFormError(null);
    try {
      await apiClient(path, { method, body });
      after();
      showToast("success", success);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "無法更新活動範本，請稍後再試。";
      if (createOpen || editing) setFormError(message);
      else showToast("error", message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function edit(template: EventTemplateRecord) {
    setEditing(template);
    setName(template.name);
    setDescription(editableRichContent(storedDescription(template)));
    setDescriptionChanged(false);
    setCalendarColor(template.calendar_color);
    setFormError(null);
  }

  function saveTemplate() {
    if (!name.trim()) return;
    void mutate(
      editing ? `/api/admin/event-templates/${editing.id}` : "/api/admin/event-templates",
      editing ? "PATCH" : "POST",
      editing ? "活動範本已更新" : "活動範本已建立",
      closeEditor,
      {
        name,
        ...(calendarColor !== (editing?.calendar_color ?? null) ? { calendar_color: calendarColor } : {}),
        ...(descriptionChanged ? { description_format: "rich_text_v1", rich_description: description } : {}),
      },
    );
  }

  return (
    <section className="space-y-3">
      {templates.length ? <ul className="divide-y divide-(--border-default) rounded-xl border border-(--border-default) bg-(--surface-default)">
        {templates.map((template) => {
          const content = editableRichContent(storedDescription(template));
          const summary = plainTextFromRichContent(content).trim() || (hasRichContentImage(content) ? "含圖片" : "尚未填寫活動說明");
          return <li key={template.id} className="flex flex-wrap items-center justify-between gap-3 p-3 sm:px-4">
            <div className="min-w-0 flex-1 basis-44">
              <h2 className="wrap-anywhere font-medium text-(--text-primary)">{template.name}</h2>
              <p className="mt-1 line-clamp-2 wrap-anywhere text-sm text-(--text-secondary)">{summary}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <ButtonLink href={`/admin/events?template=${encodeURIComponent(template.id)}`} variant="outline" size="sm">使用範本</ButtonLink>
              <TemplateMoreMenu disabled={busy}
                onEdit={() => edit(template)}
                onDuplicate={() => void mutate("/api/admin/event-templates", "POST", "活動範本已複製", () => undefined, {
                  name: copyName(template.name), description: template.description,
                  description_format: template.description_format, rich_description: template.rich_description, calendar_color: template.calendar_color,
                })}
                onDelete={() => setDeleting(template)}
              />
            </div>
          </li>;
        })}
      </ul> : <EmptyState title="目前沒有活動範本" />}

      <Modal open={createOpen || editing !== null} onClose={() => { if (!busy) closeEditor(); }} closeDisabled={busy}
        title={editing ? "編輯活動範本" : "新增活動範本"} size="lg" contentClassName="flex min-h-0 flex-col overflow-hidden p-0 sm:p-0">
        {createOpen || editing ? (
          <form method="post" className="flex min-h-0 flex-col" onSubmit={(event) => {
            event.preventDefault();
            saveTemplate();
          }}>
            <div className="min-h-0 space-y-4 overflow-y-auto p-5">
              <Field label="範本名稱" htmlFor="event-template-name" hint="套用時會帶入活動名稱，可再修改。" hintPlacement="below" required>
                <Input id="event-template-name" aria-describedby="event-template-name-hint" className="w-full"
                  value={name} onChange={(event) => setName(event.target.value)} maxLength={TEMPLATE_NAME_MAX_LENGTH} disabled={busy} required />
              </Field>
              <Field label="活動說明" htmlFor="event-template-description" action={<RichContentPreview value={description} title={name} label="活動說明預覽" />}>
                <RichTextEditor key={editing?.id ?? "new"} id="event-template-description" label="活動說明"
                  initialContent={description} disabled={busy}
                  onChange={(next) => {
                    setDescription(editableRichContent({ content: "", content_format: "rich_text_v1", rich_content: next }));
                    setDescriptionChanged(true);
                  }}
                />
              </Field>
              <Field label="行事曆顏色" htmlFor="event-template-calendar-color">
                <EventColorPicker id="event-template-calendar-color" value={calendarColor} onChange={setCalendarColor} disabled={busy} />
              </Field>
            </div>
            <div className="shrink-0 space-y-2 border-t border-(--border-default) px-5 py-3">
              <FormFeedback error={formError} />
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={closeEditor} disabled={busy}>取消</Button>
                <Button type="submit" disabled={busy || !name.trim()} isLoading={busy}>{editing ? "儲存" : "新增"}</Button>
              </div>
            </div>
          </form>
        ) : null}
      </Modal>
      <ConfirmDialog open={deleting !== null} onClose={() => setDeleting(null)} onConfirm={() => {
        if (deleting && !busy) void mutate(`/api/admin/event-templates/${deleting.id}`, "DELETE", "活動範本已刪除", () => setDeleting(null));
      }} isSubmitting={busy} title="刪除活動範本" description={deleting ? `確定要刪除「${deleting.name}」嗎？` : ""} />
    </section>
  );
}
