import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type SessionUser } from "./jwt";

export class RequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function requestUser(request: Request): Promise<string> {
  const token = new NextRequest(request.url, { headers: request.headers }).cookies.get("dashboard_session")?.value;
  const user = await verifyToken(token);
  if (!user?.lineUserId) throw new RequestError("請先登入。", 401);
  if (user.role === "remote") throw new RequestError("此帳號無法存取生活資料。", 403);
  return user.lineUserId;
}
/** The signed-in person or tablet, whatever its role (the BFF decides what each role may reach). */
export async function sessionUser(request: Request): Promise<SessionUser> {
  const token = new NextRequest(request.url, { headers: request.headers }).cookies.get("dashboard_session")?.value;
  const user = await verifyToken(token);
  if (!user?.lineUserId) throw new RequestError("請先登入。", 401);
  return user;
}
export const HOUSEHOLD_COOKIE = "dashboard_household";
/** The household last chosen on this device; HomeButler falls back to the member's own when it no longer exists. */
export function chosenHousehold(request: Request): number | null {
  const value = new NextRequest(request.url, { headers: request.headers }).cookies.get(HOUSEHOLD_COOKIE)?.value ?? "";
  return /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}
export function requestError(error: unknown) {
  const status = error instanceof RequestError ? error.status : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : "操作失敗，請稍後重試。" }, { status });
}
