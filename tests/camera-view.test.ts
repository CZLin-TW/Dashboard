import assert from "node:assert/strict";
import test from "node:test";
import { CameraError, createCameraView } from "../src/lib/camera-view";

/** A gateway that issues token-1, token-2… and answers frames with `frame(token)`. */
function gateway(frame: (token: string) => Response) {
  const calls: string[] = [];
  let entries = 0;
  const request = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    if (url === "/api/cameras/ticket") return Response.json({ url: "https://home.example.ts.net", ticket: "t" });
    assert.equal(init?.credentials, "omit");
    if (url.endsWith("/view/enter")) return Response.json({ token: `token-${++entries}`, cameras: [{ id: "a", name: "甲" }] });
    return frame((init?.body as URLSearchParams).get("token")!);
  };
  return { calls, view: createCameraView(request as typeof fetch), entries: () => entries };
}

test("cameras and pictures asked for together share one entry", async () => {
  const home = gateway(() => new Response("jpeg"));
  const [cameras] = await Promise.all([home.view.cameras(), home.view.frame("a", "small"), home.view.frame("a", "large")]);
  assert.deepEqual(cameras, [{ id: "a", name: "甲" }]);
  assert.equal(home.entries(), 1);
});

test("an expired token is replaced once, for every picture waiting on it", async () => {
  const home = gateway((token) => new Response("jpeg", { status: token === "token-1" ? 401 : 200 }));
  await Promise.all([home.view.frame("a", "small"), home.view.frame("a", "small")]);
  assert.equal(home.entries(), 2);
});

test("a token refused twice gives up instead of asking forever", async () => {
  const home = gateway(() => new Response(null, { status: 401 }));
  await assert.rejects(home.view.frame("a", "small"), (error: CameraError) => error.status === 401);
  assert.equal(home.entries(), 2);
});

test("another failure is reported without a new entry, and a failed entry can be tried again", async () => {
  const home = gateway(() => new Response(null, { status: 503 }));
  await assert.rejects(home.view.frame("a", "small"), (error: CameraError) => error.status === 503);
  assert.equal(home.entries(), 1);

  let refuse = true;
  const view = createCameraView((async (input: RequestInfo | URL) => {
    if (refuse) return new Response(null, { status: 502 });
    return Response.json(String(input).endsWith("/enter") ? { token: "x", cameras: [] } : { url: "https://home.example.ts.net", ticket: "t" });
  }) as typeof fetch);
  await assert.rejects(view.cameras(), CameraError);
  refuse = false;
  assert.deepEqual(await view.cameras(), []);
});
