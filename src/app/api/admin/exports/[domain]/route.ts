import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { authorizeAdminRequest } from "@/libs/api/admin-authorization";
import { unexpectedErrorResponse } from "@/libs/api/server-response";
import { createExportResponse, exportFormatSchema, ExportChangedError, ExportFileLimitExceededError, ExportRowLimitExceededError } from "@/libs/export/export";
import { SearchResultLimitExceededError } from "@/repositories/shared/search";
import { ADMIN_EXPORT_DOMAINS, adminExportsService, ExportEventNotFoundError, ExportFilterError, type AdminExportDomain } from "@/services/admin-exports/admin-exports.service";

const domainSchema = z.enum(ADMIN_EXPORT_DOMAINS);
const exportRequestSchema = z.strictObject({
  format: exportFormatSchema,
  filters: z.record(z.string(), z.string().min(1).max(100)),
});
const allowedFilters: Record<AdminExportDomain, readonly string[]> = {
  users: ["emailVerification"],
  memberships: ["academic_year_id", "status"],
  officers: ["academicYearId"],
  "board-games": ["category", "location", "status"],
  borrowings: ["requestedFrom", "requestedTo", "status"],
  "event-attendance": ["eventId", "status"],
};

type Context = { params: Promise<{ domain: string }> };

async function handleExport(request: Request, { params }: Context) {
  const authorization = await authorizeAdminRequest("您沒有匯出管理資料的權限");
  if (authorization.response) return authorization.response;
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ message: "請從管理後台下載匯出檔案" }, { status: 403 });
  }

  try {
    const domain = domainSchema.parse((await params).domain);
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
        return NextResponse.json({ message: "匯出請求格式不正確" }, { status: 415 });
      }
      const payload = await request.json().catch(() => null);
      const { format, filters } = exportRequestSchema.parse(payload);
      if (Object.keys(filters).some((key) => !allowedFilters[domain].includes(key))) throw new ExportFilterError();
      return createExportResponse(await adminExportsService.createDocument(domain, filters, request.signal), format);
    }
    const url = new URL(request.url);
    const format = exportFormatSchema.parse(url.searchParams.get("format"));
    if (new Set(url.searchParams.keys()).size !== url.searchParams.size) throw new ExportFilterError("匯出篩選條件重複");
    const query = Object.fromEntries(url.searchParams.entries());
    delete query.format;
    delete query.page;
    delete query.pageSize;
    const document = await adminExportsService.createDocument(domain, query, request.signal);
    return createExportResponse(document, format);
  } catch (error) {
    if (error instanceof ExportFilterError && error.message) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    if (error instanceof ZodError || error instanceof ExportFilterError) {
      return NextResponse.json({ message: "匯出格式或篩選條件不正確" }, { status: 400 });
    }
    if (error instanceof ExportRowLimitExceededError || error instanceof ExportFileLimitExceededError || error instanceof SearchResultLimitExceededError) {
      return NextResponse.json({ message: error.message }, { status: 422 });
    }
    if (error instanceof ExportChangedError) return NextResponse.json({ message: error.message }, { status: 409 });
    if (error instanceof ExportEventNotFoundError) return NextResponse.json({ message: "找不到活動" }, { status: 404 });
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return unexpectedErrorResponse(`[${request.method} /api/admin/exports/[domain]]`, error, "匯出資料失敗，請稍後再試");
  }
}

export async function GET(request: Request, context: Context) {
  return handleExport(request, context);
}

export async function POST(request: Request, context: Context) {
  return handleExport(request, context);
}
