"use client";

import { buildAdminReturnHref } from "@/utils/admin-return";
import { AdminListSection } from "@/components/(admin)/admin/AdminListSection";
import { AdminBulkActionBar } from "@/components/(admin)/admin/AdminBulkActionBar";
import { AdminCardSelectionActions } from "@/components/(admin)/admin/AdminCardSelectionActions";
import { AdminSelectionCheckbox } from "@/components/(admin)/admin/AdminSelectionCheckbox";
import { AdminUserLink } from "@/components/(admin)/admin/users/AdminUserLink";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FormFeedback } from "@/components/FormFeedback";
import { Modal } from "@/components/Modal";
import { QueryEmptyState } from "@/components/query/QueryEmptyState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { apiClient } from "@/libs/api/client";
import { useToast } from "@/contexts/ToastContext";
import type { EventAttendanceId, User, UserProfile } from "@/types/database";
import { formatDateTime, formatTaipeiDateTimeLocal, parseTaipeiDateTimeLocal } from "@/utils/date";
import { useCurrentPageSelection } from "@/hooks/useCurrentPageSelection";
import { AttendanceStatusBadge, ATTENDANCE_STATUS_LABEL } from "./AttendanceStatusBadge";

export type AttendanceRecord = {
  id: EventAttendanceId;
  user_id: string;
  status: "present" | "late" | "absent";
  attended_at: string | null;
  user: User;
  profile: UserProfile | null;
};

type AttendanceFormValues = {
  status: AttendanceRecord["status"];
  attended_at: string;
};

const emptyValue = (value: string | null | undefined) => value || "尚未填寫";

export function AttendanceRecords({
  eventId,
  eventName,
  records,
  hasQuery = false,
  summary,
  returnTo = "/admin/events",
  returnPath = `/admin/events/${eventId}`,
  clearHref,
}: {
  eventId: string;
  eventName: string;
  records: AttendanceRecord[];
  hasQuery?: boolean;
  summary?: React.ReactNode;
  returnTo?: string;
  returnPath?: string;
  clearHref?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [selectedAttendance, setSelectedAttendance] = useState<{ record: AttendanceRecord; action: "edit" | "delete" } | null>(null);
  const [values, setValues] = useState<AttendanceFormValues>({ status: "present", attended_at: "" });
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [mobileBulkMode, setMobileBulkMode] = useState(false);
  const [bulkAction, setBulkAction] = useState<"set-status" | "delete">(
    "set-status",
  );
  const [bulkStatus, setBulkStatus] =
    useState<AttendanceRecord["status"]>("present");
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const editingAttendance = selectedAttendance?.action === "edit" ? selectedAttendance.record : null;
  const deletingAttendance = selectedAttendance?.action === "delete" ? selectedAttendance.record : null;
  const {
    selectedIds,
    selectedCount,
    allSelected,
    partiallySelected,
    setItemSelected: setAttendanceSelected,
    setCurrentPageSelected,
    clearSelection,
  } = useCurrentPageSelection(records.map((record) => record.id));
  const selectedRecords = records.filter((record) => selectedIds.has(record.id));
  const isMutating = isSaving || isDeleting || isBulkUpdating;

  const openEditDialog = (record: AttendanceRecord) => {
    setSelectedAttendance({ record, action: "edit" });
    setValues({
      status: record.status,
      attended_at: record.attended_at ? formatTaipeiDateTimeLocal(new Date(record.attended_at)) : "",
    });
    setEditError(null);
  };

  const closeEditDialog = () => {
    if (isSaving) return;
    setSelectedAttendance(null);
    setEditError(null);
  };

  const openDeleteDialog = (record: AttendanceRecord) => {
    setSelectedAttendance({ record, action: "delete" });
    setDeleteError(null);
  };

  const closeDeleteDialog = () => {
    if (isDeleting) return;
    setSelectedAttendance(null);
    setDeleteError(null);
  };

  const saveAttendance = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAttendance) return;

    setIsSaving(true);
    setEditError(null);
    try {
      await apiClient(`/api/admin/events/${eventId}/attendances/${editingAttendance.id}`, {
        method: "PATCH",
        body: {
          status: values.status,
          attended_at: values.status === "absent" ? null : values.attended_at ? parseTaipeiDateTimeLocal(values.attended_at) : null,
        },
      });
      setSelectedAttendance(null);
      showToast("success", "出席紀錄已更新");
      router.refresh();
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : "更新簽到紀錄失敗，請稍後再試。");
    } finally {
      setIsSaving(false);
    }
  };

  const removeAttendance = async () => {
    if (!deletingAttendance) return;

    setIsDeleting(true);
    setDeleteError(null);
    try {
      await apiClient(`/api/admin/events/${eventId}/attendances/${deletingAttendance.id}`, { method: "DELETE" });
      setSelectedAttendance(null);
      showToast("success", "出席紀錄已刪除");
      router.refresh();
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : "刪除簽到紀錄失敗，請稍後再試。");
    } finally {
      setIsDeleting(false);
    }
  };

  const applyBulkAttendanceAction = async () => {
    if (!selectedRecords.length) return;

    setIsBulkUpdating(true);
    setBulkFeedback(null);
    try {
      const response = await apiClient<{ data: { updatedCount: number } }>(
        `/api/admin/events/${eventId}/attendances/batch`,
        {
          method: "PATCH",
          body: {
            action: bulkAction,
            ...(bulkAction === "set-status" ? { status: bulkStatus } : {}),
            records: selectedRecords.map((record) => ({
              id: record.id,
              expected_status: record.status,
              expected_attended_at: record.attended_at,
            })),
          },
        },
      );
      clearSelection();
      setIsBulkDialogOpen(false);
      setBulkFeedback({
        tone: "success",
        message: bulkAction === "delete"
          ? `已刪除 ${response.data.updatedCount} 筆簽到紀錄。`
          : `已更新 ${response.data.updatedCount} 筆簽到紀錄。`,
      });
      router.refresh();
    } catch (caught) {
      setIsBulkDialogOpen(false);
      setBulkFeedback({
        tone: "error",
        message:
          caught instanceof Error
            ? caught.message
            : bulkAction === "delete"
              ? "批次刪除簽到紀錄失敗，請稍後再試。"
              : "批次更新簽到紀錄失敗，請稍後再試。",
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  if (!records.length) {
    return hasQuery ? (
      <QueryEmptyState
        title="找不到符合條件的簽到紀錄"
        clearHref={clearHref ?? buildAdminReturnHref(returnPath, returnTo, "/admin/events")}
      />
    ) : (
      <EmptyState title="目前還沒有簽到紀錄" description="可由上方按鈕手動新增簽到紀錄。" />
    );
  }

  return (
    <>
      {bulkFeedback ? (
        <FormFeedback
          error={bulkFeedback.tone === "error" ? bulkFeedback.message : null}
          success={bulkFeedback.tone === "success" ? bulkFeedback.message : null}
        />
      ) : null}

        <AdminBulkActionBar
          summary={summary}
          mobileMode={mobileBulkMode}
          onMobileModeChange={(active) => { setMobileBulkMode(active); if (!active) clearSelection(); }}
          selectPage={<div className="flex items-center gap-1 text-xs whitespace-nowrap"><AdminSelectionCheckbox checked={allSelected} indeterminate={partiallySelected} disabled={isMutating} onCheckedChange={setCurrentPageSelected} label="選取目前頁面的所有簽到紀錄" />全選本頁</div>}
          selectedCount={selectedCount}
          disabled={isMutating}

          mobileActions={
            <>
              <label className="grid min-w-0 gap-1.5 text-sm font-medium text-(--text-primary)">
                目標狀態
                <Select
                  aria-label="批次更新簽到狀態"
                  value={bulkStatus}
                  disabled={isMutating}
                  onChange={(event) =>
                    setBulkStatus(event.target.value as AttendanceRecord["status"])
                  }
                  className="w-full"
                >
                  {Object.entries(ATTENDANCE_STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </Select>
              </label>
              <div className="grid min-w-0 grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={isMutating}
                  onClick={() => { setBulkAction("set-status"); setIsBulkDialogOpen(true); }}
                >
                  批次更新
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={isMutating}
                  onClick={() => { setBulkAction("delete"); setIsBulkDialogOpen(true); }}
                >
                  批次刪除
                </Button>
              </div>
            </>
          }
          onClear={() => { clearSelection(); setMobileBulkMode(false); }}
        >
        <Select
          aria-label="批次處理簽到紀錄"
          value={bulkAction}
          disabled={isMutating}
          onChange={(event) =>
            setBulkAction(event.target.value as "set-status" | "delete")
          }
          className="w-auto"
        >
          <option value="set-status">更新狀態</option>
          <option value="delete">刪除紀錄</option>
        </Select>
        {bulkAction === "set-status" ? <label className="flex items-center gap-2 text-sm text-(--text-secondary)">
          目標狀態
          <Select
            aria-label="批次更新簽到狀態"
            value={bulkStatus}
            disabled={isMutating}
            onChange={(event) =>
              setBulkStatus(event.target.value as AttendanceRecord["status"])
            }
            className="w-auto"
          >
            {Object.entries(ATTENDANCE_STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </label> : null}
        <Button
          type="button"
          size="sm"
          variant={bulkAction === "delete" ? "danger" : "primary"}
          disabled={isMutating}
          onClick={() => setIsBulkDialogOpen(true)}
        >
          {bulkAction === "delete" ? "批次刪除" : "批次更新"}
        </Button>
        </AdminBulkActionBar>

      <AdminListSection scrollLabel="活動簽到紀錄資料表捲動區" className="hidden lg:block">
        <Table aria-label="活動簽到紀錄" className="min-w-[960px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <AdminSelectionCheckbox
                  checked={allSelected}
                  indeterminate={partiallySelected}
                  disabled={isMutating}
                  onCheckedChange={setCurrentPageSelected}
                  label="選取目前頁面的所有簽到紀錄"
                />
              </TableHead>
              <TableHead>使用者名稱</TableHead>
              <TableHead>真實姓名</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>學號</TableHead>
              <TableHead>狀態</TableHead>
              <TableHead>簽到時間</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((record) => (
              <TableRow key={record.id}>
                <TableCell className="w-12">
                  <AdminSelectionCheckbox
                    checked={selectedIds.has(record.id)}
                    disabled={isMutating}
                    onCheckedChange={(checked) => setAttendanceSelected(record.id, checked)}
                    label={`選取 ${record.user.name} 的簽到紀錄`}
                  />
                </TableCell>
                <TableCell className="min-w-32 max-w-52 font-medium">
                  <Link
                    href={`/admin/users/${record.user.id}`}
                    className="line-clamp-2 wrap-anywhere text-(--interactive-primary) hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)"
                    title={record.user.name}
                  >
                    {record.user.name}
                  </Link>
                </TableCell>
                <TableCell className="min-w-32 max-w-48 wrap-anywhere">{emptyValue(record.profile?.real_name)}</TableCell>
                <TableCell className="min-w-52 break-all">{record.user.email}</TableCell>
                <TableCell className="min-w-28">{emptyValue(record.profile?.student_id)}</TableCell>
                <TableCell className="whitespace-nowrap"><AttendanceStatusBadge status={record.status} /></TableCell>
                <TableCell className="whitespace-nowrap">{formatDateTime(record.attended_at)}</TableCell>
                <TableCell className="whitespace-nowrap text-right"><AttendanceRowActions record={record} disabled={isMutating} onEdit={openEditDialog} onDelete={openDeleteDialog} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </AdminListSection>

      <div className="grid gap-2.5 lg:hidden">
        {records.map((record) => (
          <Card key={record.id} selected={mobileBulkMode && selectedIds.has(record.id)} className="w-full min-w-0 max-w-full p-3 sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">

                <AdminUserLink
                  userId={record.user.id}
                  identity={{
                    ...record.user,
                    real_name: record.profile?.real_name ?? null,
                    student_id: record.profile?.student_id ?? null,
                  }}
                  disambiguation="email"
                  variant="mobile"
                  className="min-w-0 flex-1"
                />
              </div>
              <span className="shrink-0"><AttendanceStatusBadge status={record.status} /></span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <p className="min-w-0"><span className="block text-(--muted)">學號</span>{emptyValue(record.profile?.student_id)}</p>
              <p className="min-w-0"><span className="block text-(--muted)">簽到時間</span>{formatDateTime(record.attended_at)}</p>
            </div>
            <AdminCardSelectionActions
              active={mobileBulkMode}
              className="mt-3"
              checkbox={
                <AdminSelectionCheckbox showLabel
                  checked={selectedIds.has(record.id)}
                  disabled={isMutating}
                  onCheckedChange={(checked) => setAttendanceSelected(record.id, checked)}
                  label={`選取 ${record.user.name} 的簽到紀錄`}
                />
              }
            >
              <div className="flex flex-wrap gap-2">
                <AttendanceRowActions record={record} disabled={isMutating} onEdit={openEditDialog} onDelete={openDeleteDialog} />
              </div>
            </AdminCardSelectionActions>
          </Card>
        ))}
      </div>

      <Modal open={editingAttendance !== null} onClose={closeEditDialog} title="編輯簽到紀錄">
        <form onSubmit={saveAttendance} className="space-y-4">
          <Field label="狀態" htmlFor="attendance-status" required>
            <Select id="attendance-status" required className="w-full" value={values.status} disabled={isSaving} onChange={(event) => setValues((current) => ({ ...current, status: event.target.value as AttendanceRecord["status"] }))}>
              {Object.entries(ATTENDANCE_STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          {values.status !== "absent" ? <Field label="簽到時間" htmlFor="attendance-time"><Input id="attendance-time" className="w-full" type="datetime-local" value={values.attended_at} disabled={isSaving} onChange={(event) => setValues((current) => ({ ...current, attended_at: event.target.value }))} /></Field> : null}
          <FormFeedback error={editError} />
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={isSaving} onClick={closeEditDialog}>取消</Button>
            <Button type="submit" isLoading={isSaving}>{isSaving ? "儲存中…" : "儲存變更"}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={deletingAttendance !== null} onClose={closeDeleteDialog} onConfirm={removeAttendance} isSubmitting={isDeleting} title="刪除簽到紀錄" description={deletingAttendance ? `確定要刪除這筆簽到紀錄嗎？\n使用者名稱：${deletingAttendance.user.name}\n真實姓名：${emptyValue(deletingAttendance.profile?.real_name)}\n活動：${eventName}\n刪除後將無法復原。${deleteError ? ` ${deleteError}` : ""}` : ""} />
      <ConfirmDialog
        open={isBulkDialogOpen}
        onClose={() => !isBulkUpdating && setIsBulkDialogOpen(false)}
        onConfirm={applyBulkAttendanceAction}
        isSubmitting={isBulkUpdating}
        title={bulkAction === "delete" ? "批次刪除簽到紀錄" : "批次更新簽到狀態"}
        description={bulkAction === "delete"
          ? `確定要刪除已選取的 ${selectedCount} 筆簽到紀錄嗎？此操作無法復原；系統會重新檢查每筆狀態，任一筆已變更時不會刪除任何資料。`
          : `確定要將已選取的 ${selectedCount} 筆簽到紀錄更新為「${ATTENDANCE_STATUS_LABEL[bulkStatus]}」嗎？`}
        confirmLabel={bulkAction === "delete" ? "刪除已選紀錄" : "更新已選紀錄"}
        confirmVariant={bulkAction === "delete" ? "danger" : "primary"}
      />
    </>
  );
}

function AttendanceRowActions({ record, disabled, onEdit, onDelete }: { record: AttendanceRecord; disabled: boolean; onEdit: (record: AttendanceRecord) => void; onDelete: (record: AttendanceRecord) => void; }) {
  return <div className="flex shrink-0 gap-2"><Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onEdit(record)}>編輯</Button><Button type="button" size="sm" variant="danger" disabled={disabled} onClick={() => onDelete(record)}>刪除</Button></div>;
}
