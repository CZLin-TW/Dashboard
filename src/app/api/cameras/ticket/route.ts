import { NextResponse } from "next/server";
import { requestUser, requestError, RequestError } from "@/lib/request-user";
import { zoneEditorConfig, zoneEditorTicket } from "@/lib/zone-editor";

// 看監視器的通行票：只給一般成員（遙控器在 proxy.ts 與 requestUser 各擋一次）。畫面由瀏覽器
// 直接向家中主機拿，不經過這裡，也不儲存。
export async function POST(request: Request) {
  try {
    await requestUser(request);
    const config = zoneEditorConfig();
    if (!config) throw new RequestError("尚未設定監視器。", 404);
    const ticket = await zoneEditorTicket(config, Date.now(), { ret: new URL(request.url).origin, use: "view" });
    return NextResponse.json({ url: config.url, ticket }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err: unknown) {
    return requestError(err);
  }
}
