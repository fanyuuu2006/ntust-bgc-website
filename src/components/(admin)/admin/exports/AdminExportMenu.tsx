"use client";

import { Download } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { FormFeedback } from "@/components/FormFeedback";
import { useHydrated } from "@/hooks/useHydrated";
import { useToast } from "@/contexts/ToastContext";
import type { AdminExportDomain } from "@/services/admin-exports/admin-exports.service";
import type { ExportFormat } from "@/libs/export/types";

type NamedChoice = { id: string; name: string };
type Props = { className?: string } & (
  | { domain: "users" | "borrowings" }
  | { domain: "memberships" | "officers"; years: readonly { id: string; year: string }[] }
  | { domain: "board-games"; categories: readonly NamedChoice[]; locations: readonly NamedChoice[] }
  | { domain: "event-attendance"; event: NamedChoice }
);

const domainLabels: Record<AdminExportDomain, string> = {
  users: "使用者資料",
  memberships: "社員資格",
  officers: "幹部資料",
  "board-games": "桌遊資料",
  borrowings: "桌遊借用紀錄",
  "event-attendance": "活動簽到紀錄",
};

function ExportSelect({ name, label, allLabel, choices, disabled }: {
  name: string;
  label: string;
  allLabel: string;
  choices: readonly (readonly [string, string])[];
  disabled: boolean;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id}>
      <Select id={id} name={name} disabled={disabled}>
        <option value="">{allLabel}</option>
        {choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Select>
    </Field>
  );
}

function ExportFilters({ resource, disabled }: { resource: Props; disabled: boolean }) {
  const fromId = useId();
  const toId = useId();
  switch (resource.domain) {
    case "users":
      return <ExportSelect name="emailVerification" label="Email 驗證" allLabel="全部使用者" disabled={disabled}
        choices={[["verified", "已驗證"], ["unverified", "未驗證"]]} />;
    case "memberships":
    case "officers":
      return <>
        <ExportSelect name={resource.domain === "memberships" ? "academic_year_id" : "academicYearId"} label="學年度" allLabel="全部學年度" disabled={disabled}
          choices={resource.years.map(({ id, year }) => [id, year])} />
        {resource.domain === "memberships" ? (
          <ExportSelect name="status" label="社員資格狀態" allLabel="全部狀態" disabled={disabled}
            choices={[["pending", "待處理"], ["active", "生效中"], ["expired", "已失效"], ["suspended", "已停用"], ["cancelled", "已取消"]]} />
        ) : null}
      </>;
    case "board-games":
      return <>
        <ExportSelect name="category" label="桌遊種類" allLabel="全部種類" disabled={disabled} choices={resource.categories.map(({ id, name }) => [id, name])} />
        <ExportSelect name="location" label="桌遊位置" allLabel="全部位置" disabled={disabled} choices={resource.locations.map(({ id, name }) => [id, name])} />
        <ExportSelect name="status" label="桌遊狀態" allLabel="全部狀態" disabled={disabled}
          choices={[["available", "可借用"], ["borrowed", "借出中"], ["maintenance", "維護中"], ["lost", "遺失"], ["damaged", "損壞"], ["retired", "已退役"]]} />
      </>;
    case "borrowings":
      return <>
        <ExportSelect name="status" label="借用狀態" allLabel="全部狀態" disabled={disabled}
          choices={[["pending", "待審核"], ["approved", "已核准"], ["rejected", "已拒絕"], ["borrowed", "借出中"], ["returned", "已歸還"], ["cancelled", "已取消"]]} />
        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-medium">申請日期（臺北時間）</legend>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            <Field label="起日" htmlFor={fromId}><Input type="date" id={fromId} name="requestedFrom" disabled={disabled} /></Field>
            <Field label="迄日" htmlFor={toId}><Input type="date" id={toId} name="requestedTo" disabled={disabled} /></Field>
          </div>
        </fieldset>
      </>;
    case "event-attendance":
      return <>
        <p className="wrap-anywhere text-sm font-medium">{resource.event.name}</p>
        <input type="hidden" name="eventId" value={resource.event.id} />
        <ExportSelect name="status" label="簽到狀態" allLabel="全部簽到紀錄" disabled={disabled}
          choices={[["present", "出席"], ["late", "遲到"], ["absent", "缺席"]]} />
      </>;
  }
}

export function AdminExportMenu(props: Props) {
  const { domain, className } = props;
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const formatId = useId();
  const isHydrated = useHydrated();
  const { showToast } = useToast();

  useEffect(() => () => pending.current?.abort(), []);

  function close() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setError(null);
    setOpen(false);
  }

  async function download(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const filters = Object.fromEntries(
      [...new FormData(event.currentTarget)].filter(([, value]) => typeof value === "string" && value !== ""),
    );
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/exports/${domain}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, filters }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || "匯出資料失敗，請稍後再試。");
      }
      const filename = response.headers.get("content-disposition")?.match(/filename="([a-z0-9_.-]+)"/i)?.[1];
      if (!filename) throw new Error("無法取得有效的匯出檔案，請重新登入或稍後再試。");
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setOpen(false);
      const count = response.headers.get("X-Export-Row-Count");
      showToast("success", count === null ? "已開始下載匯出檔案" : `已開始下載，共 ${Number(count).toLocaleString("zh-TW")} 筆資料`);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "匯出資料失敗，請稍後再試。");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <>
      <Button type="button" variant="outline" className={className} aria-haspopup="dialog" disabled={!isHydrated} onClick={() => { setFormat("xlsx"); setOpen(true); }}>
        <Download aria-hidden="true" className="size-4" />
        匯出資料
      </Button>
      <Modal open={open} onClose={close} size="md" title={`匯出${domainLabels[domain]}`}>
        {open ? <form onSubmit={download} method="post" className="space-y-4" aria-busy={busy}>
          <ExportFilters resource={props} disabled={busy} />
          <Field label="檔案格式" htmlFor={formatId}>
            <Select id={formatId} value={format} disabled={busy} onChange={(event) => setFormat(event.target.value as ExportFormat)}>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="csv">CSV（純文字試算表）</option>
              <option value="json">JSON（供程式讀取）</option>
            </Select>
          </Field>
          {domain !== "board-games" ? (
            <p className="text-sm text-(--text-muted)">
              檔案含個人資料，請依社務用途使用。{format === "csv" ? "匯入試算表時，請將學號欄設為文字以保留前導零。" : ""}
            </p>
          ) : null}
          <FormFeedback error={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>{busy ? "取消下載" : "取消"}</Button>
            <Button type="submit" isLoading={busy}>下載</Button>
          </div>
        </form> : null}
      </Modal>
    </>
  );
}
