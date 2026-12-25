import { NextResponse } from "next/server";
import { requestUser, requestError, RequestError } from "@/lib/request-user";
import { isCameraId, zoneEditorConfig, zoneEditorEntry } from "@/lib/zone-editor";

// 一般成員才拿得到票（requestUser 擋未登入與遙控器；proxy.ts 的遙控器白名單也沒有這條路徑）。
// 回應是導向，不是資料：瀏覽器直接被帶到家中主機的編輯工具。
export async function GET(request: Request) {
  try {
    await requestUser(request);
    const config = zoneEditorConfig();
    if (!config) throw new RequestError("尚未設定區域編輯。", 404);
    const { origin, searchParams } = new URL(request.url);
    const camera = searchParams.get("camera") ?? "";
    const claims = { ret: origin, ...(isCameraId(camera) ? { camera } : {}) };
    return new NextResponse(null, {
      status: 302,
      headers: { Location: await zoneEditorEntry(config, Date.now(), claims), "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (err: unknown) {
    return requestError(err);
  }
}
