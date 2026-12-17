import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminRequest } from "@/libs/api/admin-authorization";
import { unexpectedErrorResponse } from "@/libs/api/server-response";
import { eventSeriesService } from "@/services/events/event-series.service";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authorization = await authorizeAdminRequest("沒有讀取系列活動的權限");
  if (authorization.response) return authorization.response;
  try {
    const { id } = await context.params;
    const parsed = z.uuid().safeParse(id);
    if (!parsed.success) return NextResponse.json({ message: "系列活動識別碼無效" }, { status: 400 });
    const result = await eventSeriesService.getById(parsed.data);
    if (!result) return NextResponse.json({ message: "找不到系列活動" }, { status: 404 });
    return NextResponse.json({ data: result });
  } catch (error) {
    return unexpectedErrorResponse("[GET /api/admin/event-series/:id]", error, "讀取系列活動失敗");
  }
}
