import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { authorizeAdminRequest } from "@/libs/api/admin-authorization";
import { unexpectedErrorResponse } from "@/libs/api/server-response";
import { eventTemplatesService } from "@/services/events/event-templates.service";

type TemplateRoute = { params: Promise<{ id: string }> };
const templateId = z.uuid({ message: "活動範本 ID 格式不正確" });

export async function GET(_: Request, { params }: TemplateRoute) {
  try {
    const auth = await authorizeAdminRequest("管理活動範本");
    if (auth.response) return auth.response;
    const data = await eventTemplatesService.get(templateId.parse((await params).id));
    if (!data) return NextResponse.json({ message: "找不到活動範本" }, { status: 404 });
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ message: "活動範本 ID 格式不正確" }, { status: 400 });
    return unexpectedErrorResponse("[GET /api/admin/event-templates/[id]]", error, "讀取活動範本失敗，請稍後再試");
  }
}

export async function PATCH(request: Request, { params }: TemplateRoute) {
  try {
    const auth = await authorizeAdminRequest("管理活動範本");
    if (auth.response) return auth.response;
    const id = templateId.parse((await params).id);
    const data = await eventTemplatesService.update(id, await request.json());
    if (!data) return NextResponse.json({ message: "找不到活動範本，請重新載入清單" }, { status: 404 });
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ message: "範本資料格式不正確", errors: z.flattenError(error).fieldErrors }, { status: 400 });
    if (error instanceof SyntaxError) return NextResponse.json({ message: "範本資料格式不正確" }, { status: 400 });
    return unexpectedErrorResponse("[PATCH /api/admin/event-templates/[id]]", error, "更新活動範本失敗，請稍後再試");
  }
}

export async function DELETE(_: Request, { params }: TemplateRoute) {
  try {
    const auth = await authorizeAdminRequest("管理活動範本");
    if (auth.response) return auth.response;
    await eventTemplatesService.delete(templateId.parse((await params).id));
    return NextResponse.json({ data: null });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ message: "活動範本 ID 格式不正確" }, { status: 400 });
    return unexpectedErrorResponse("[DELETE /api/admin/event-templates/[id]]", error, "刪除活動範本失敗，請稍後再試");
  }
}
