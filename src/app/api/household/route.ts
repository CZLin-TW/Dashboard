import { NextResponse } from "next/server";
import { hb } from "@/lib/hb";
import { HOUSEHOLD_COOKIE, requestError, requestUser, sessionUser, RequestError } from "@/lib/request-user";
import type { Households } from "@/lib/api";

// 目前看哪一戶，記在這個裝置上。手動選擇只給 LINE 登入的成員（requestUser 擋遙控器）；
// 之後自動切換的訊號也是來設定這同一個狀態。
export async function PUT(request: Request) {
  try {
    await requestUser(request);
    const user = await sessionUser(request);
    const id = ((await request.json().catch(() => null)) as { id?: unknown } | null)?.id;
    if (typeof id !== "number" || !Number.isInteger(id) || id < 1) throw new RequestError("戶別不正確。", 400);
    const now = await hb("GET", "/v2/households", { user, household: id }) as Households;
    if (now.current !== id) throw new RequestError("找不到這一戶。", 404);
    const response = NextResponse.json(now, { headers: { "Cache-Control": "private, no-store" } });
    response.cookies.set(HOUSEHOLD_COOKIE, String(id), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  } catch (err: unknown) {
    return requestError(err);
  }
}
