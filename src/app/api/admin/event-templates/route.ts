import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { authorizeAdminRequest } from "@/libs/api/admin-authorization";
import { unexpectedErrorResponse } from "@/libs/api/server-response";
import { eventTemplatesService } from "@/services/events/event-templates.service";

export async function GET() {
  try {
    const auth = await authorizeAdminRequest("管理活動範本");
    if (auth.response) return auth.response;
    const data = await eventTemplatesService.list();
    return NextResponse.json({ data });
  } catch (error) {
    return unexpectedErrorResponse("[GET /api/admin/event-templates]", error, "讀取活動範本失敗，請稍後再試");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authorizeAdminRequest("管理活動範本");
    if (auth.response) return auth.response;
    const data = await eventTemplatesService.create(await request.json());
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ message: "範本資料格式不正確", errors: z.flattenError(error).fieldErrors }, { status: 400 });
    if (error instanceof SyntaxError) return NextResponse.json({ message: "範本資料格式不正確" }, { status: 400 });
    return unexpectedErrorResponse("[POST /api/admin/event-templates]", error, "建立活動範本失敗，請稍後再試");
  }
}
