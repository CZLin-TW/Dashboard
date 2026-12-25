import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/jwt";
import { isDemoMode } from "@/lib/demo/config";

const PUBLIC_PATHS = ["/login", "/api/auth", "/api/debug", "/api/version", "/manifest.webmanifest", "/icons"];

// 遙控器（role "remote"，受限身分）只准用裝置頁，資料一律走 /api/hb。預設拒絕：新的頁面或 API
// （例如 /api/household、/api/cameras）不會無意間對它開放。
const REMOTE_ALLOWED_PAGES = ["/devices"];

function remotePathAllowed(pathname: string): boolean {
  // Everything HomeButler serves goes through /api/hb, whose own table (src/lib/hb-rules.ts) says per
  // path whether the remote may use it; that table is deny-by-default too.
  if (pathname.startsWith("/api/hb/")) return true;
  return REMOTE_ALLOWED_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isDemoMode()) {
    // Defense in depth: no API route (including public auth endpoints) runs on the server.
    // Client mock gaps, direct HTTP requests and newly added routes all fail closed.
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Demo APIs are simulated in the browser only." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    if (pathname === "/login") return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/_next") || pathname.startsWith("/favicon")) {
    return NextResponse.next();
  }

  // 真正驗簽 + 驗 exp（不再只看 cookie 是否存在）——否則隨便偽造一個非空 cookie
  // 就能過閘、進到所有帶 server API key proxy 到後端的 data/control route。
  const user = await verifyToken(request.cookies.get("dashboard_session")?.value);
  if (!user) {
    // API 路由回 401 JSON（不要把 fetch 307 導到 login HTML）；頁面導向 login。
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login?error=unauthorized", request.url));
  }

  // 遙控器：server 端強制只能用裝置頁 + 其所需 API。這層是真正的權限閘門，
  // 前端藏導覽列只是化妝——Dashboard 是公開 URL，光藏 UI 擋不住直接打 API。
  if (user.role === "remote" && !remotePathAllowed(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/devices", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
