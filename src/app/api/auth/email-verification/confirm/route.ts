import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { reportUnexpectedError } from "@/libs/observability/report";
import { emailVerificationService } from "@/services/email-verification/email-verification.service";
import { EMAIL_VERIFICATION_COOKIE } from "@/libs/email/verification-link";

function verificationPage(request: Request, result: "success" | "invalid" | "error", errorId?: string) {
  const location = new URL("/verify-email", request.url);
  location.searchParams.set("result", result);
  if (errorId) location.searchParams.set("errorId", errorId);
  const response = NextResponse.redirect(location, { status: 303 });
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "no-store");
  if (result !== "error") response.cookies.set({ name: EMAIL_VERIFICATION_COOKIE, value: "", path: "/", maxAge: 0 });
  return response;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const legacyToken = formData.get("token");
    const sameOrigin = request.headers.get("origin") === new URL(request.url).origin;
    const token = typeof legacyToken === "string" && legacyToken
      ? legacyToken
      : sameOrigin ? (await cookies()).get(EMAIL_VERIFICATION_COOKIE)?.value : undefined;
    if (typeof token !== "string") return verificationPage(request, "invalid");

    const result = await emailVerificationService.verify(token);
    return verificationPage(
      request,
      result === "verified" ? "success" : "invalid",
    );
  } catch (error) {
    const errorId = reportUnexpectedError(error, { context: "[POST /api/auth/email-verification/confirm]" });
    return verificationPage(request, "error", errorId);
  }
}
