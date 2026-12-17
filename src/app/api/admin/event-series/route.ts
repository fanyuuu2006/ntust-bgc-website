import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { authorizeAdminRequest } from "@/libs/api/admin-authorization";
import { unexpectedErrorResponse } from "@/libs/api/server-response";
import { eventSeriesService } from "@/services/events/event-series.service";
import { RepositoryError } from "@/repositories/shared/errors";

export async function POST(request: Request) {
  const authorization = await authorizeAdminRequest("沒有建立系列活動的權限");
  if (authorization.response) return authorization.response;
  try {
    const result = await eventSeriesService.create(authorization.user.id, await request.json());
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ message: "系列活動資料格式不正確", errors: error.flatten().fieldErrors }, { status: 400 });
    if (error instanceof RepositoryError && typeof error.cause === "object" && error.cause
      && "code" in error.cause && error.cause.code === "22023") {
      return NextResponse.json({ message: "這次送出與先前的活動設定不同，請重新送出。" }, { status: 409 });
    }
    return unexpectedErrorResponse("[POST /api/admin/event-series]", error, "建立系列活動失敗");
  }
}
