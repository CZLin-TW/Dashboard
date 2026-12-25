import assert from "node:assert/strict";
import test from "node:test";
import { lightName, type LightingArea } from "../src/lib/lighting";

test("a light nobody renamed shows its Hue name, not an empty title", () => {
  const area = { id: "light.demo", area_id: 1, display_name: "", hue_name: "書桌", room: "" } as LightingArea;
  assert.equal(lightName(area), "書桌");
  assert.equal(lightName({ ...area, display_name: "閱讀燈" }), "閱讀燈");
  assert.equal(lightName({ ...area, hue_name: undefined }), "light.demo");
});
