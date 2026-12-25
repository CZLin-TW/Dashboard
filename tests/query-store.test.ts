import assert from "node:assert/strict";
import test from "node:test";
import { clearQueryCache, queryKey, querySnapshot, refreshQuery, subscribeQuery } from "../src/lib/query-store";

test("queries share in-flight reads; replaced requests cannot overwrite fresh data", async () => {
  const original = globalThis.fetch;
  const pending: ((value: Response) => void)[] = [];
  globalThis.fetch = () => new Promise(resolve => pending.push(resolve));
  const url = "/api/hb/todos", key = queryKey("alice", url);
  const unsubscribe = subscribeQuery(key, () => {});
  try {
    const old = refreshQuery(key, url);
    assert.equal(refreshQuery(key, url), old);
    assert.equal(pending.length, 1);
    const fresh = refreshQuery(key, url, true);
    pending[1](Response.json([{ name: "fresh" }])); await fresh;
    pending[0](Response.json([{ name: "old" }])); await old;
    assert.deepEqual(querySnapshot(key).data, [{ name: "fresh" }]);
    assert.equal(querySnapshot(queryKey("bob", url)).hasData, false);
  } finally { unsubscribe(); clearQueryCache(); globalThis.fetch = original; }
});

test("failed refresh keeps good data and timestamp; first failure is not empty success", async () => {
  const original = globalThis.fetch;
  const url = "/api/hb/todos", key = queryKey("alice", url);
  try {
    globalThis.fetch = async () => Response.json([{ name: "kept" }]);
    await refreshQuery(key, url);
    const before = querySnapshot(key);
    globalThis.fetch = async () => new Response(null, { status: 503 });
    await refreshQuery(key, url);
    assert.deepEqual(querySnapshot(key).data, before.data);
    assert.equal(querySnapshot(key).updatedAt, before.updatedAt);
    assert.ok(querySnapshot(key).error);
    const emptyKey = queryKey("bob", url);
    await refreshQuery(emptyKey, url);
    assert.equal(querySnapshot(emptyKey).hasData, false);
    assert.ok(querySnapshot(emptyKey).error);
  } finally { clearQueryCache(); globalThis.fetch = original; }
});

test("logout invalidates pending results even if transport ignores abort", async () => {
  const original = globalThis.fetch;
  let resolve!: (value: Response) => void;
  globalThis.fetch = () => new Promise(done => { resolve = done; });
  const url = "/api/hb/home", key = queryKey("alice", url);
  try {
    const pending = refreshQuery(key, url);
    clearQueryCache();
    resolve(Response.json({ private: "must disappear" })); await pending;
    assert.equal(querySnapshot(key).hasData, false);
  } finally { clearQueryCache(); globalThis.fetch = original; }
});

test("revoked private access discards the last successful response", async () => {
  const original = globalThis.fetch;
  const url = "/api/hb/todos", key = queryKey("alice", url);
  try {
    globalThis.fetch = async () => Response.json([{ secret: "private" }]);
    await refreshQuery(key, url);
    globalThis.fetch = async () => new Response(null, { status: 403 });
    await refreshQuery(key, url);
    assert.equal(querySnapshot(key).hasData, false);
    assert.equal(querySnapshot(key).data, undefined);
  } finally { clearQueryCache(); globalThis.fetch = original; }
});

test("an obsolete unauthorized response cannot erase a newer successful read", async () => {
  const original = globalThis.fetch;
  const pending: ((value: Response) => void)[] = [];
  globalThis.fetch = () => new Promise(resolve => pending.push(resolve));
  const url = "/api/hb/todos", key = queryKey("alice", url);
  try {
    const old = refreshQuery(key, url);
    const fresh = refreshQuery(key, url, true);
    pending[1](Response.json(["fresh"])); await fresh;
    pending[0](new Response(null, {status:401})); await old;
    assert.deepEqual(querySnapshot(key).data, ["fresh"]);
  } finally { clearQueryCache(); globalThis.fetch = original; }
});

test("who is in which room, now or earlier, is never written to the device", async () => {
  const scope = globalThis as Record<string, unknown>;
  const original = globalThis.fetch, saved = new Map<string, string>();
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => { saved.set(k, v); }, removeItem: (k: string) => { saved.delete(k); },
    key: (i: number) => [...saved.keys()][i] ?? null, get length() { return saved.size; } };
  Object.assign(scope, { window: {}, document: { documentElement: { dataset: {} } }, localStorage: storage, sessionStorage: storage });
  try {
    const read = async (url: string, body: unknown) => {
      globalThis.fetch = async () => Response.json(body);
      const key = queryKey("alice", url);
      await refreshQuery(key, url);
      assert.deepEqual(querySnapshot(key).data, body);
      return JSON.parse(saved.get(key) ?? "null").data;
    };
    assert.deepEqual(await read("/api/hb/devices", { rooms: ["客廳"], areas: [{ name: "客廳", temperature: 26, occupied: true }] }),
      { rooms: ["客廳"], areas: [{ name: "客廳", temperature: 26 }] });
    assert.deepEqual(await read("/api/hb/history", { areas: { 客廳: [] }, occupancy: { 客廳: [{ t: "2026-01-01T00:00:00Z", occupied: true }] } }), { areas: { 客廳: [] } });
  } finally {
    clearQueryCache(); globalThis.fetch = original;
    for (const name of ["window", "document", "localStorage", "sessionStorage"]) delete scope[name];
  }
});
