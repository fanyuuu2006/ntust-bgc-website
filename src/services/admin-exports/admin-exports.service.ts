import "server-only";

import { z } from "zod";
import { ADMIN_EXPORT_ROW_LIMIT, ExportChangedError, ExportRowLimitExceededError } from "@/libs/export/export";
import type { ExportColumn, ExportDocument, ExportPrimitive } from "@/libs/export/types";
import { readSingleQueryValue } from "@/libs/query-params";
import { usersService } from "@/services/users/users.service";
import { membershipService } from "@/services/memberships/memberships.service";
import { listAdminMembershipsQuerySchema } from "@/services/memberships/memberships.schema";
import { officerPositionsService } from "@/services/officer-positions/officer-positions.service";
import { boardGamesService } from "@/services/board-games/board-games.service";
import { listAdminBoardGamesQuerySchema, listBorrowingsQuerySchema } from "@/services/board-games/board-games.schema";
import { eventsService } from "@/services/events/events.service";
import { addDaysToDateOnly, isValidDateOnly, parseTaipeiDateTimeLocal } from "@/utils/date";

export const ADMIN_EXPORT_DOMAINS = ["users", "memberships", "officers", "board-games", "borrowings", "event-attendance"] as const;
export type AdminExportDomain = (typeof ADMIN_EXPORT_DOMAINS)[number];
type Row = Record<string, ExportPrimitive>;
type Document = ExportDocument<Row>;
type RawQuery = Record<string, string | string[] | undefined>;
export class ExportFilterError extends Error {}

const membershipTypeLabels = { annual: "一般社員", lifetime: "終生社員" } as const;
const membershipStatusLabels = { pending: "待處理", active: "有效", expired: "已到期", suspended: "停權", cancelled: "已取消" } as const;
const boardGameStatusLabels = { available: "可借用", borrowed: "借出中", maintenance: "維護中", lost: "遺失", damaged: "損壞", retired: "已退役" } as const;
const borrowingStatusLabels = { pending: "待審核", approved: "已核准", rejected: "已拒絕", borrowed: "借出中", returned: "已歸還", cancelled: "已取消" } as const;
const attendanceStatusLabels = { present: "出席", late: "遲到", absent: "缺席" } as const;

function columns<RowType extends Row>(items: readonly ExportColumn<RowType>[]): readonly ExportColumn<Row>[] {
  return items as readonly ExportColumn<Row>[];
}

const EXPORT_PAGE_SIZE = 100;

async function readExportRows<T extends { id: string | number }>(
  read: (pagination: { page: number; pageSize: number }) => Promise<{ data: T[]; total: number }>,
  signal?: AbortSignal,
): Promise<T[]> {
  signal?.throwIfAborted();
  const first = await read({ page: 1, pageSize: EXPORT_PAGE_SIZE });
  if (first.total > ADMIN_EXPORT_ROW_LIMIT) throw new ExportRowLimitExceededError(first.total);
  const rows = [...first.data];
  for (let page = 2; (page - 1) * EXPORT_PAGE_SIZE < first.total; page += 1) {
    signal?.throwIfAborted();
    const next = await read({ page, pageSize: EXPORT_PAGE_SIZE });
    if (next.total !== first.total) throw new ExportChangedError();
    rows.push(...next.data);
  }
  signal?.throwIfAborted();
  if (rows.length !== first.total || new Set(rows.map(({ id }) => id)).size !== first.total) {
    throw new ExportChangedError();
  }
  return rows;
}

function filtersOf(values: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => key !== "page" && key !== "pageSize" && value !== undefined && value !== "" && value !== null)) as Record<string, string | number | boolean>;
}

function parseListFilters<T extends Record<string, unknown>>(schema: z.ZodType<T>, query: RawQuery): T {
  const parsed = schema.parse(query);
  for (const [key, input] of Object.entries(query)) {
    const value = readSingleQueryValue(input)?.trim();
    if (value && parsed[key] === undefined) throw new ExportFilterError();
  }
  return parsed;
}

const exportSearch = z.string().trim().max(100).optional();
const exportOrderDirection = z.enum(["asc", "desc"]).default("desc");

function rejectUnknownFilters(query: RawQuery, allowed: readonly string[]) {
  if (Object.keys(query).some((key) => !allowed.includes(key) && key !== "page" && key !== "pageSize")) {
    throw new ExportFilterError();
  }
}

async function usersDocument(query: RawQuery, signal?: AbortSignal): Promise<Document> {
  rejectUnknownFilters(query, ["search", "emailVerification", "orderBy", "orderDirection"]);
  const search = exportSearch.parse(readSingleQueryValue(query.search));
  const emailVerification = z.enum(["verified", "unverified"]).optional().parse(readSingleQueryValue(query.emailVerification));
  const orderBy = z.enum(["name", "created_at"]).default("created_at").parse(readSingleQueryValue(query.orderBy));
  const orderDirection = exportOrderDirection.parse(readSingleQueryValue(query.orderDirection));
  const rows = await readExportRows((pagination) => usersService.listForAdmin({ ...pagination, search, emailVerification, orderBy, orderDirection }, true), signal);
  return {
    domain: "users", filenameBase: "users", worksheetName: "使用者", filters: filtersOf({ search, emailVerification, orderBy, orderDirection }),
    columns: columns([
      { key: "id", header: "使用者 ID", width: 38 }, { key: "username", header: "使用者名稱", width: 24 },
      { key: "realName", header: "真實姓名", width: 18 }, { key: "studentId", header: "學號", width: 16 },
      { key: "email", header: "Email", width: 30 }, { key: "accountState", header: "帳號狀態", width: 12 },
      { key: "verificationState", header: "Email 驗證", width: 14 }, { key: "createdAt", header: "建立時間", kind: "instant", width: 20 },
    ] as const),
    rows: rows.map((user) => ({ id: user.id, username: user.closed_at ? "已註銷使用者" : user.name, realName: user.closed_at ? null : user.profile?.real_name ?? null, studentId: user.closed_at ? null : user.profile?.student_id ?? null, email: user.closed_at ? null : user.email, accountState: user.closed_at ? "已註銷" : "開啟", verificationState: user.closed_at ? "不適用" : user.email_verified_at ? "已驗證" : "未驗證", createdAt: user.created_at })),
  };
}

async function membershipsDocument(query: RawQuery, signal?: AbortSignal): Promise<Document> {
  const parsed = parseListFilters(listAdminMembershipsQuerySchema, query);
  const rows = await readExportRows((pagination) => membershipService.listAdminMemberships({ ...parsed, ...pagination }, true), signal);
  return {
    domain: "memberships", filenameBase: parsed.academic_year_id ? "memberships-filtered" : "memberships", worksheetName: "社員資格", filters: filtersOf(parsed),
    columns: columns([
      { key: "id", header: "社員資格 ID", width: 38 }, { key: "academicYear", header: "學年度", width: 12 },
      { key: "realName", header: "真實姓名", width: 18 }, { key: "username", header: "使用者名稱", width: 24 },
      { key: "studentId", header: "學號", width: 16 }, { key: "typeCode", header: "資格類型代碼", width: 16 },
      { key: "typeLabel", header: "資格類型", width: 14 }, { key: "statusCode", header: "狀態代碼", width: 14 },
      { key: "statusLabel", header: "狀態", width: 12 }, { key: "joinedAt", header: "加入時間", kind: "instant", width: 20 },
      { key: "createdAt", header: "建立時間", kind: "instant", width: 20 },
    ] as const),
    rows: rows.map((item) => ({ id: item.id, academicYear: item.academic_year?.year ?? null, realName: item.user.closed_at ? null : item.user_profile?.real_name ?? null, username: item.user.closed_at ? "已註銷使用者" : item.user.name, studentId: item.user.closed_at ? null : item.user_profile?.student_id ?? null, typeCode: item.type, typeLabel: membershipTypeLabels[item.type], statusCode: item.status, statusLabel: membershipStatusLabels[item.status], joinedAt: item.joined_at, createdAt: item.created_at })),
  };
}

async function officersDocument(query: RawQuery, signal?: AbortSignal): Promise<Document> {
  rejectUnknownFilters(query, ["search", "academicYearId"]);
  const search = exportSearch.parse(readSingleQueryValue(query.search));
  const academicYearCandidate = readSingleQueryValue(query.academicYearId);
  const academicYearId = z.uuid().optional().parse(academicYearCandidate);
  const rows = await readExportRows((pagination) => officerPositionsService.listForAdmin({ ...pagination, search, academicYearId }, true), signal);
  return {
    domain: "officers", filenameBase: "officers", worksheetName: "幹部職位", filters: filtersOf({ search, academicYearId }),
    columns: columns([
      { key: "id", header: "職位 ID", width: 38 }, { key: "academicYear", header: "學年度", width: 12 },
      { key: "title", header: "職稱", width: 24 }, { key: "realName", header: "真實姓名", width: 18 },
      { key: "username", header: "使用者名稱", width: 24 }, { key: "studentId", header: "學號", width: 16 },
      { key: "createdAt", header: "建立時間", kind: "instant", width: 20 },
    ] as const),
    rows: rows.map((item) => ({ id: item.id, academicYear: item.academic_year?.year ?? null, title: item.title, realName: item.user.closed_at ? null : item.user_profile?.real_name ?? null, username: item.user.closed_at ? "已註銷使用者" : item.user.name, studentId: item.user.closed_at ? null : item.user_profile?.student_id ?? null, createdAt: item.created_at })),
  };
}

async function boardGamesDocument(query: RawQuery, signal?: AbortSignal): Promise<Document> {
  const parsed = parseListFilters(listAdminBoardGamesQuerySchema, query);
  const rows = await readExportRows((pagination) => boardGamesService.listAdminBoardGamesWithCategoryAndLocation({ ...pagination, search: parsed.search, status: parsed.status, categoryId: parsed.category, locationId: parsed.location, orderBy: parsed.orderBy, orderDirection: parsed.orderDirection }), signal);
  return {
    domain: "board-games", filenameBase: "board-games", worksheetName: "桌遊社產", filters: filtersOf(parsed),
    columns: columns([
      { key: "id", header: "桌遊 ID", width: 38 }, { key: "inventoryNumber", header: "社產編號", kind: "number", width: 14 },
      { key: "name", header: "桌遊名稱", width: 30 }, { key: "category", header: "種類", width: 18 },
      { key: "location", header: "位置", width: 18 }, { key: "statusCode", header: "狀態代碼", width: 14 },
      { key: "statusLabel", header: "狀態", width: 12 }, { key: "createdAt", header: "建立時間", kind: "instant", width: 20 },
      { key: "updatedAt", header: "更新時間", kind: "instant", width: 20 },
    ] as const),
    rows: rows.map((item) => ({ id: item.id, inventoryNumber: item.inventory_number, name: item.name, category: item.category?.name ?? null, location: item.location?.name ?? null, statusCode: item.status, statusLabel: boardGameStatusLabels[item.status], createdAt: item.created_at, updatedAt: item.updated_at })),
  };
}

async function borrowingsDocument(query: RawQuery, signal?: AbortSignal): Promise<Document> {
  const { requestedFrom, requestedTo, ...listFilters } = query;
  const date = z.iso.date().refine(isValidDateOnly).optional();
  const from = date.parse(readSingleQueryValue(requestedFrom));
  const to = date.parse(readSingleQueryValue(requestedTo));
  if (from && to && from > to) throw new ExportFilterError("申請日期的起日須早於或等於迄日。");
  const requestedSince = from ? parseTaipeiDateTimeLocal(`${from}T00:00`) : undefined;
  const requestedBefore = to ? parseTaipeiDateTimeLocal(`${addDaysToDateOnly(to, 1)}T00:00`) : undefined;
  if (requestedSince === null || requestedBefore === null) throw new ExportFilterError("申請日期超出可匯出範圍。");
  const parsed = parseListFilters(listBorrowingsQuerySchema, listFilters);
  const rows = await readExportRows((pagination) => boardGamesService.listBorrowings({
    ...parsed, ...pagination, requestedSince, requestedBefore,
  }, true), signal);
  return {
    domain: "borrowings", filenameBase: "borrowings", worksheetName: "桌遊借用", filters: filtersOf({ ...parsed, requestedFrom: from, requestedTo: to }),
    columns: columns([
      { key: "id", header: "借用 ID", kind: "number", width: 14 }, { key: "boardGame", header: "桌遊名稱", width: 28 },
      { key: "inventoryNumber", header: "社產編號", kind: "number", width: 14 }, { key: "realName", header: "借用者真實姓名", width: 18 },
      { key: "username", header: "借用者使用者名稱", width: 24 }, { key: "studentId", header: "借用者學號", width: 16 },
      { key: "statusCode", header: "狀態代碼", width: 14 }, { key: "statusLabel", header: "狀態", width: 12 },
      { key: "requestedAt", header: "申請時間", kind: "instant", width: 20 }, { key: "approvedAt", header: "核准時間", kind: "instant", width: 20 },
      { key: "rejectedAt", header: "拒絕時間", kind: "instant", width: 20 }, { key: "cancelledAt", header: "取消時間", kind: "instant", width: 20 },
      { key: "borrowedAt", header: "借出時間", kind: "instant", width: 20 }, { key: "dueAt", header: "應歸還時間", kind: "instant", width: 20 },
      { key: "returnedAt", header: "歸還時間", kind: "instant", width: 20 }, { key: "approvedBy", header: "核准者使用者名稱", width: 24 },
    ] as const),
    rows: rows.map((item) => ({ id: item.id, boardGame: item.board_game.name, inventoryNumber: item.board_game.inventory_number, realName: item.user.closed_at ? null : item.user_profile?.real_name ?? null, username: item.user.closed_at ? "已註銷使用者" : item.user.name, studentId: item.user.closed_at ? null : item.user_profile?.student_id ?? null, statusCode: item.status, statusLabel: borrowingStatusLabels[item.status], requestedAt: item.created_at, approvedAt: item.approved_at, rejectedAt: item.rejected_at, cancelledAt: item.cancelled_at, borrowedAt: item.borrowed_at, dueAt: item.due_at, returnedAt: item.returned_at, approvedBy: item.approved_by_user?.name ?? null })),
  };
}

export class ExportEventNotFoundError extends Error {}

async function attendanceDocument(query: RawQuery, signal?: AbortSignal): Promise<Document> {
  rejectUnknownFilters(query, ["eventId", "search", "orderDirection", "status"]);
  const eventId = z.uuid().parse(readSingleQueryValue(query.eventId));
  const search = exportSearch.parse(readSingleQueryValue(query.search));
  const orderDirection = exportOrderDirection.parse(readSingleQueryValue(query.orderDirection));
  const status = z.enum(["present", "late", "absent"]).optional().parse(readSingleQueryValue(query.status));
  const event = await eventsService.getEventById(eventId);
  if (!event) throw new ExportEventNotFoundError();
  const rows = await readExportRows((pagination) => eventsService.listAttendancesForAdmin(eventId, { ...pagination, search, orderDirection, status }, true), signal);
  return {
    domain: "event-attendance", filenameBase: `event-attendance-${eventId}`, worksheetName: "活動簽到", filters: filtersOf({ eventId, search, orderDirection, status }),
    columns: columns([
      { key: "eventId", header: "活動 ID", width: 38 }, { key: "eventName", header: "活動名稱", width: 30 },
      { key: "attendanceId", header: "簽到 ID", kind: "number", width: 14 }, { key: "realName", header: "真實姓名", width: 18 },
      { key: "username", header: "使用者名稱", width: 24 }, { key: "studentId", header: "學號", width: 16 },
      { key: "statusCode", header: "簽到狀態代碼", width: 16 }, { key: "statusLabel", header: "簽到狀態", width: 14 },
      { key: "attendedAt", header: "簽到時間", kind: "instant", width: 20 },
    ] as const),
    rows: rows.map((item) => ({ eventId, eventName: event.name, attendanceId: item.id, realName: item.user.closed_at ? null : item.profile?.real_name ?? null, username: item.user.closed_at ? "已註銷使用者" : item.user.name, studentId: item.user.closed_at ? null : item.profile?.student_id ?? null, statusCode: item.status, statusLabel: attendanceStatusLabels[item.status], attendedAt: item.attended_at })),
  };
}

export const adminExportsService = {
  createDocument: async (domain: AdminExportDomain, query: RawQuery, signal?: AbortSignal): Promise<Document> => {
    switch (domain) {
      case "users": return usersDocument(query, signal);
      case "memberships": return membershipsDocument(query, signal);
      case "officers": return officersDocument(query, signal);
      case "board-games": return boardGamesDocument(query, signal);
      case "borrowings": return borrowingsDocument(query, signal);
      case "event-attendance": return attendanceDocument(query, signal);
    }
  },
};
