import { NextResponse, type NextRequest } from "next/server";
import { EMAIL_VERIFICATION_COOKIE, EMAIL_VERIFICATION_COOKIE_AGE } from "@/libs/email/verification-link";

/** 在頁面、資源與分析程式載入前移出驗證連結的憑證。此步驟只接收連結，憑證仍由確認端點驗證及消耗。 */
export function proxy(request: NextRequest) {
  const tokens = request.nextUrl.searchParams.getAll("token");
  if (!tokens.length) return NextResponse.next();

  const token = tokens.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(tokens[0]) ? tokens[0] : "";
  const destination = request.nextUrl.clone();
  destination.search = "";
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set({
    name: EMAIL_VERIFICATION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: token ? EMAIL_VERIFICATION_COOKIE_AGE : 0,
  });
  return response;
}

export const config = { matcher: "/verify-email" };
