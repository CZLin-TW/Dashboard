// 監視器畫面：瀏覽器直接向家裡的閘道要，不經過本站，也不存在任何地方。
// 本站只發一張 60 秒的票（/api/cameras/ticket），閘道收票後給一個短效 token；token 與最後一張畫面都只在記憶體。

export interface CameraInfo { id: string; name: string }
export type FrameSize = "small" | "large";

interface Session { url: string; token: string; cameras: CameraInfo[] }

export class CameraError extends Error {
  constructor(readonly status: number) { super(`camera ${status}`); }
}

type Fetch = typeof fetch;

/** One session for the page. Concurrent callers share one entry; a refused token is replaced once. */
export function createCameraView(request: Fetch = (...args) => fetch(...args)) {
  let session: Promise<Session> | null = null;

  async function enter(): Promise<Session> {
    const ticket = await request("/api/cameras/ticket", { method: "POST" });
    if (!ticket.ok) throw new CameraError(ticket.status);
    const { url, ticket: value } = await ticket.json() as { url: string; ticket: string };
    const entered = await request(`${url}/view/enter`, {
      method: "POST", credentials: "omit", cache: "no-store", body: new URLSearchParams({ ticket: value }),
    });
    if (!entered.ok) throw new CameraError(entered.status);
    const { token, cameras } = await entered.json() as { token: string; cameras: CameraInfo[] };
    return { url, token, cameras };
  }

  function current(): Promise<Session> {
    if (!session) {
      const entering = enter();
      session = entering;
      entering.catch(() => { if (session === entering) session = null; });
    }
    return session;
  }

  async function frame(camera: string, size: FrameSize, signal?: AbortSignal): Promise<Blob> {
    for (let attempt = 0; ; attempt++) {
      const used = current();
      const { url, token } = await used;
      const response = await request(`${url}/view/frame`, {
        method: "POST", credentials: "omit", cache: "no-store", signal,
        body: new URLSearchParams({ token, camera, size }),
      });
      if (response.ok) return response.blob();
      if (response.status !== 401) throw new CameraError(response.status);
      if (session === used) session = null;
      if (attempt > 0) throw new CameraError(401);
    }
  }

  return { cameras: async () => (await current()).cameras, frame };
}

export type CameraView = ReturnType<typeof createCameraView>;
