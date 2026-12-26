import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TheaterControls, TheaterPanel, TheaterSettings } from "../src/components/devices/theater-panel";
import type { TheaterSummary } from "../src/lib/theater";

const summary: TheaterSummary = {
  agent_id: "fake", flags: { kef_link: true, tv_screen_auto: false, tv_avr_sync: true },
};
const idle = { offline: false, loading: false, stale: false, saving: false, saveError: null, refetch: async () => {}, setFlag: async () => {} };
function render(extra = {}, data = summary) {
  return renderToStaticMarkup(createElement(TheaterControls, { summary: data, theater: { ...idle, ...extra } }));
}
test("theater accepts older agents and locks every switch while saving, stale or offline", () => {
  assert.equal((render().match(/role="switch"/g) ?? []).length, 3);
  for (const state of [{ saving: true }, { stale: true }, { offline: true }]) {
    const markup = render(state);
    const switches = markup.match(/<button[^>]*role="switch"[^>]*>/g) ?? [];
    assert.equal(switches.length, 3);
    assert.ok(switches.every(button => button.includes("disabled")));
  }
});
test("theater distinguishes API availability, device staleness and picture recovery", () => {
  const troubled = { ...summary,
    devices: { ls60: { power: "on", stale: true, error: "offline" } },
    health: { api: "ok", appletv: { sha: "abc1234", stale: false, restore_pending: "retry" } },
  };
  const markup = render({}, troubled);
  assert.ok(!markup.includes("連不上劇院服務"));
  assert.ok(render({ offline: true }, troubled).includes("連不上劇院服務"));
  assert.ok(markup.includes("部分設備狀態尚未更新"));
  assert.ok(markup.includes("畫面恢復重試中"));
  assert.ok(renderToStaticMarkup(createElement(TheaterSettings, { summary: troubled })).includes("abc1234"));
});
test("theater says so when nothing could ever be read, and stays quiet when all is well", () => {
  const unread = renderToStaticMarkup(createElement(TheaterPanel, { summary: null, theater: { ...idle, offline: true } }));
  assert.ok(unread.includes("連不上劇院服務") && unread.includes("重新整理"));
  assert.ok(!render().includes("重新整理"));
});
