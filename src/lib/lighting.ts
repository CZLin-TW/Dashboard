import type { LightColorState } from "@/lib/light-color";

// 照明區域（Hue 的房間、區域與單顆燈），格式見 HomeButler `/v2/lighting`。

export interface LightingScene { id: string; name: string; resource_type?: string; recall_action?: string }

export interface LightingEffect { key: string; label: string; supported_count: number; total_count: number; partial?: boolean }

export interface LightingArea {
  id: string;
  area_id: number;
  resource_type?: string;
  hue_resource_type?: string;
  owner_type?: string;
  hue_name?: string;
  /** 家人自己取的名稱；沒取過是空字串，顯示時用 `lightName`。 */
  display_name: string;
  custom_name?: string;
  /** 放在裝置頁的哪個房間；空白＝不屬於任何房間。只影響 Dashboard，不改 HA 的區域。 */
  room: string;
  on?: boolean | null;
  brightness?: number | null;
  light_count?: number;
  scenes?: LightingScene[];
  effects?: LightingEffect[];
  color_control?: LightColorState;
}

export interface LightingPayload { areas: LightingArea[] }

export const lightName = (area: LightingArea) => area.display_name || area.hue_name || area.id;

/** 整個房間、區域或「全家」；單顆燈與內部燈群不列。 */
export function isLightRoom(area: LightingArea): boolean {
  return ["room", "zone", "bridge_home"].includes(area.hue_resource_type || area.owner_type || "");
}

/** 名稱以「HA」開頭的場景是家裡自動照明用的那幾個，畫面上去掉「HA」。 */
const AUTO_SCENE = "HA居家照明";
const isHaScene = (scene: LightingScene) => scene.name.startsWith("HA");
export const sceneLabel = (scene: LightingScene) => isHaScene(scene) ? scene.name.slice(2).trim() || scene.name : scene.name;

/** 主面板放 HA 場景，其餘收進設定；沒有 HA 場景的區域就把原本的場景放主面板。 */
export function splitScenes(area: LightingArea): { main: LightingScene[]; others: LightingScene[] } {
  const scenes = area.scenes ?? [];
  const main = scenes.filter(isHaScene);
  return main.length ? { main, others: scenes.filter((s) => !isHaScene(s)) } : { main: scenes, others: [] };
}

/** 開燈＝交回自動照明；沒有那個場景的區域就單純打開。 */
export const autoScene = (area: LightingArea) => area.scenes?.find((s) => s.name === AUTO_SCENE);
