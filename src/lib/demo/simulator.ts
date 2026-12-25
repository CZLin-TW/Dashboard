import { createDemoState, dateAt, devicesPage, history, DEMO_MEMBER, HOUSEHOLDS, type DemoState, type Row } from "./fixtures";
import type { RecurrenceRule, Schedule } from "../api";
import { dewTargetHumidity, isNight } from "../dehumidifier";

// Simulates HomeButler's /v2 API as the browser sees it (/api/hb/...). Same answers and refusals as the
// real one in the cases the pages rely on; anything not simulated is refused, never sent anywhere.

const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Dashboard-Demo": "1" } });
const error = (message: string, status = 400) => json({ error: message }, status);
const str = (value: unknown, fallback = "") => value === undefined || value === null ? fallback : String(value);
const AC_LABEL: Record<string, string> = { cool: "冷氣", heat: "暖氣", dry: "除濕", fan_only: "送風", heat_cool: "自動" };
const FAN_LABEL: Record<string, string> = { auto: "自動", low: "低", medium: "中", high: "高" };
const STATUS_LABEL: Record<Schedule["status"], string> = { pending: "待執行", claimed: "處理中", done: "已執行", failed: "執行失敗",
  unknown: "待確認", expired: "已過期", cancelled: "已取消" };

/** An independent store per browser tab. Unknown requests never fall through to a backend. */
export function createSimulator(initial = createDemoState(), persist: (state: DemoState) => void = () => {}) {
  const state = structuredClone(initial);
  const nextId = () => state.nextId++;
  // HomeButler's /v2/revisions: one number per kind, moved by every successful change (not saved).
  const revisions = { todos: 1, food: 1, schedules: 1, devices: 1, lighting: 1 };
  const kindOf = (p: string) => p.startsWith("todo") ? "todos" : p.startsWith("food") ? "food" : p.startsWith("schedules") ? "schedules"
    : p.startsWith("lighting") ? "lighting" : p.startsWith("devices") || p.startsWith("rooms") ? "devices" : null;

  /** A repeating rule; `from` holds the time, visibility and light settings (a to-do, or the form itself). */
  function addRule(title: string, rule: Row, from: object): number {
    const f = from as Row;
    const made = { id: nextId(), title, rule: rule.rule as RecurrenceRule, weekdays: (rule.weekdays as number[]) ?? [],
      month_day: (rule.month_day as number) ?? null, interval_days: (rule.interval_days as number) ?? null, due_time: f.due_time ? str(f.due_time) : null,
      end_time: f.due_time && f.end_time ? str(f.end_time) : null, assignee: DEMO_MEMBER,
      visibility: f.visibility === "public" ? "public" as const : "private" as const, light_reminder: f.light_reminder === true,
      light_area_ids: (f.light_area_ids as number[]) ?? [], start_date: str(rule.start_date ?? f.due_date, dateAt(0)),
      end_date: rule.end_date ? str(rule.end_date) : null, summary: "", active: true };
    made.summary = ruleSummary(made);
    state.templates.push(made);
    return made.id;
  }

  async function dispatch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = decodeURIComponent(url.pathname);
    const method = request.method;
    if (path.startsWith(DEMO_CAMERAS) && method === "POST") return demoCamera(path, new URLSearchParams(await request.text()), state);
    let b: Row = {};
    if (method !== "GET" && method !== "HEAD") {
      const text = await request.text();
      if (text) {
        try {
          const parsed = JSON.parse(text);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return error("需要 JSON 物件");
          b = parsed;
        } catch { return error("JSON 格式錯誤"); }
      }
    }

    if (path === "/api/auth/me" && method === "GET") return json({ lineUserId: "demo-local-only", name: DEMO_MEMBER, role: "member" });
    if (path === "/api/auth/logout" && method === "POST") return json({ ok: true });
    if (path.startsWith("/api/auth/")) return error("測試模式使用模擬身分，不提供正式登入", 403);
    if (path === "/api/household" && method === "PUT") {
      if (!HOUSEHOLDS.some(h => h.id === b.id)) return error("找不到這一戶", 404);
      state.household = b.id as number;
      return json({ current: state.household, households: HOUSEHOLDS });
    }
    if (path === "/api/cameras/ticket" && method === "POST") return json({ url: url.origin + DEMO_CAMERAS, ticket: "demo" });
    if (!path.startsWith("/api/hb/")) return error(`測試模式尚未模擬：${method} ${path}`, 501);
    if (state.scenario === "error") return error("模擬 API 失敗：請切回正常情境重試", 503);
    const p = path.slice("/api/hb/".length);
    const offline = state.scenario === "offline";
    const deviceCommand = /^(devices\/(ac|ir)|dehumidifiers\/[^/]+\/control|lighting\/|theater)/.test(p) && method !== "GET";
    if (offline && (deviceCommand || p === "lighting" || p === "theater")) return error("模擬設備離線", 503);
    const mine = state.todos.filter(t => t.visibility === "public" || t.owner === DEMO_MEMBER);
    const visible = mine.filter(t => t.status === "open");
    const recent = (at?: string) => !!at && Date.now() - Date.parse(at) < 7 * 86400_000;
    const clean = <T extends { owner?: string }>(t: T) => { const { owner, ...rest } = t; void owner; return rest; };

    if (method === "GET") {
      switch (p) {
        case "devices": return json(devicesPage(state));
        case "history": return json(history(state));
        case "revisions": return json(revisions);
        case "households": return json({ current: state.household, households: HOUSEHOLDS });
        case "todos": return json({ todos: visible.map(clean), done: mine.filter(t => t.status === "done" && recent(t.completed_at)).map(clean), templates: state.templates.filter(t => t.active).map(({ active, ...t }) => { void active; return t; }),
          light_areas: state.areas.filter(a => a.reminders).map(a => ({ id: a.area_id, name: a.display_name || a.hue_name, is_default: a.is_default })),
          members: [DEMO_MEMBER, "其他成員"] });
        case "food": return json({ food: state.food.filter(f => f.household_id === state.household),
          used: state.used.filter(f => f.household_id === state.household && recent(f.consumed_at)) });
        case "lighting": return json({ areas: state.household === HOUSEHOLDS[0].id ? state.areas : [] });
        case "theater": return json(state.theater);
      }
      if (p.startsWith("history")) return json(history(state));
      return error(`測試模式尚未模擬：${method} ${path}`, 501);
    }

    // ── devices ──
    let m = p.match(/^devices\/ac\/(.+)$/);
    if (m && method === "POST") {
      const ac = state.acs.find(a => a.name === m![1]);
      if (!ac) return error("找不到「" + m[1] + "」", 409);
      if (b.power === "off") Object.assign(ac, { power: "off", mode: null, temperature: null, fan: null });
      else {
        const t = Number(b.temperature ?? ac.temperature ?? 26);
        if (!Number.isFinite(t) || t < 16 || t > 30) return error("空調溫度需介於 16 至 30 度", 409);
        Object.assign(ac, { power: "on", temperature: Math.floor(t + 0.5), mode: AC_LABEL[str(b.mode, "cool")] ?? "冷氣", fan: FAN_LABEL[str(b.fan_speed, "auto")] ?? "自動" });
      }
      ac.updated_at = Date.now() / 1000;
      return json({ status: "success", message: "HA 已執行" });
    }
    m = p.match(/^devices\/ir\/(.+)$/);
    if (m && method === "POST") {
      const ir = state.irs.find(i => i.name === m![1]);
      if (!ir || !ir.buttons.some(x => x.label === b.button)) return error("找不到這個按鈕", 409);
      return json({ status: "success", message: "已送出" });
    }

    // ── room order ──
    if (p === "rooms/order" && method === "PUT") {
      const rooms = Array.isArray(b.rooms) ? b.rooms.map(r => str(r).trim()) : null;
      if (!rooms || rooms.some(r => !r) || new Set(rooms).size !== rooms.length) return error("房間名稱不可空白或重複", 422);
      state.roomOrder = rooms;
      return json({ rooms });
    }

    // ── e-ink frame ──
    if (p === "frame" && method === "PUT") {
      if (state.household !== HOUSEHOLDS[0].id) return error("這一戶沒有電子相框", 404);
      const times = Array.isArray(b.times) ? b.times.map(t => str(t)) : [];
      if (typeof b.enabled !== "boolean" || times.length < 1 || times.length > 4 || new Set(times).size !== times.length
        || times.some(t => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return error("更新時間需為不重複的 HH:MM", 422);
      state.frame = { enabled: b.enabled, times: times.sort() };
      return json(state.frame);
    }

    // ── dehumidifiers ──
    m = p.match(/^dehumidifiers\/(.+)\/(control|rule)$/);
    if (m) {
      const unit = state.dehumidifiers.find(d => d.name === m![1]);
      if (!unit) return error("找不到這台除濕機", 404);
      if (m[2] === "control" && method === "POST") {
        if (unit.rule.auto_mode) return error(`${unit.name} 目前處於自動模式，請先關閉自動模式才能手動控制`, 409);
        if (b.power === "off") unit.status.power = false;
        else unit.status.power = true;
        if (typeof b.mode === "string") unit.status.mode = b.mode;
        if (typeof b.humidity === "number") unit.status.target = `${b.humidity}%`;
        unit.status.updated_at = new Date().toISOString();
        return json({ status: "success", message: `${unit.name} 指令已送出` });
      }
      if (m[2] === "rule" && method === "PUT") {
        const rule = unit.rule;
        if (typeof b.threshold === "number" && (b.threshold < 30 || b.threshold > 80)) return error("目標濕度需介於 30%～80%", 422);
        if (b.sensor_name !== undefined) rule.sensor_name = str(b.sensor_name);
        if (typeof b.duration_min === "number") rule.duration_min = b.duration_min;
        if (typeof b.threshold === "number") { rule.threshold = b.threshold; rule.threshold_source = "fixed"; }
        if (b.threshold_source === "fixed" || b.threshold_source === "dewpoint") rule.threshold_source = b.threshold_source;
        else if (b.threshold_source !== undefined) return error("目標濕度來源只能是 fixed 或 dewpoint", 409);
        if (typeof b.dew_day === "number") rule.dew_day = b.dew_day;
        if (b.dew_night === null || typeof b.dew_night === "number") rule.dew_night = b.dew_night;
        if (typeof b.night_start === "number") rule.night_start = b.night_start;
        if (typeof b.night_end === "number") rule.night_end = b.night_end;
        if (typeof b.rh_cap_day === "number") rule.rh_cap_day = b.rh_cap_day;
        if (typeof b.rh_cap_night === "number") rule.rh_cap_night = b.rh_cap_night;
        const turningOn = b.auto_mode === true && !rule.auto_mode;
        rule.auto_mode = b.auto_mode === true;
        const dew = rule.threshold_source === "dewpoint";
        const hour = new Date().getHours();
        const night = isNight(hour, rule.night_start, rule.night_end);
        const dewNow = night ? rule.dew_night : rule.dew_day;
        rule.effective_threshold = !dew ? rule.threshold : dewTargetHumidity({ dewDay: rule.dew_day, dewNight: rule.dew_night,
          nightStart: rule.night_start, nightEnd: rule.night_end, rhCapDay: rule.rh_cap_day, rhCapNight: rule.rh_cap_night }, unit.sensor_temperature, hour);
        const cap = night ? rule.rh_cap_night : rule.rh_cap_day;
        rule.basis = !dew ? "fixed" : rule.effective_threshold < cap ? (night ? "night" : "day") : "cap";
        rule.dew_in_effect = dew ? dewNow : null;
        rule.no_temperature = dew && dewNow !== null && unit.sensor_temperature === null;
        rule.on_at = rule.effective_threshold + 2;
        rule.off_at = rule.effective_threshold - 1;
        rule.phase = rule.auto_mode ? "idle_humid" : "disabled";
        if (turningOn && unit.sensor_humidity !== null) {
          unit.status.power = unit.sensor_humidity >= rule.effective_threshold;
          rule.last_event = unit.status.power ? "toggled_immediate_on" : "toggled_immediate_off";
        }
        return json(unit);
      }
    }

    // ── schedules ──
    if (p === "schedules" && method === "POST") {
      const kind = b.target_kind as Schedule["target_kind"];
      const name = str(b.target_name);
      const exists = (kind === "ac" && state.acs.some(a => a.name === name)) || (kind === "ir" && state.irs.some(i => i.name === name))
        || (kind === "dehumidifier" && state.dehumidifiers.some(d => d.name === name));
      if (!exists) return error("找不到這台設備", 409);
      const match = str(b.due_local).match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/);
      if (!match) return error("時間格式請用 YYYY-MM-DD HH:MM", 409);
      const s: Schedule = { id: nextId(), target_kind: kind, target_name: name, params: (b.params ?? {}) as Record<string, unknown>,
        due_at: new Date(`${match[1]}T${match[2]}:00+08:00`).toISOString(), due_local: str(b.due_local), source: "user", status: "pending",
        status_label: STATUS_LABEL.pending, result: "", created_by: DEMO_MEMBER, editable: true };
      state.schedules.push(s);
      return json(s);
    }
    m = p.match(/^schedules\/(\d+)$/);
    if (m) {
      const s = state.schedules.find(x => x.id === Number(m![1]));
      if (!s) return error("找不到這筆排程", 404);
      if (method === "PATCH") {
        if (s.status !== "pending") return error("這筆排程已經不是待執行，不能修改", 409);
        if (b.due_local !== undefined) {
          const match = str(b.due_local).match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/);
          if (!match) return error("時間格式請用 YYYY-MM-DD HH:MM", 409);
          s.due_local = str(b.due_local);
          s.due_at = new Date(`${match[1]}T${match[2]}:00+08:00`).toISOString();
        }
        if (b.params !== undefined) s.params = b.params as Record<string, unknown>;
        return json(s);
      }
      if (method === "DELETE") {
        if (s.status === "pending") { s.status = "cancelled"; s.editable = false; }
        else if (s.status === "failed" || s.status === "unknown") state.schedules = state.schedules.filter(x => x !== s);
        else return error("這筆排程不能移除", 409);
        s.status_label = STATUS_LABEL[s.status];
        return json(s);
      }
    }

    // ── to-dos ──
    const areaIds = (value: unknown) => {
      if (value === undefined) return true;
      return Array.isArray(value) && value.length > 0 && value.every(id => state.areas.some(a => a.area_id === id && a.reminders));
    };
    if (p === "todos" && method === "POST") {
      if (!str(b.title).trim() || !b.due_date) return error("事項與日期必填", 409);
      if (b.light_reminder && !areaIds(b.light_area_ids)) return error("請選擇有效的提醒區域", 409);
      const end = demoEnd(str(b.due_date), b.due_time ? str(b.due_time) : null, b.end_date ? str(b.end_date) : null,
        b.end_time ? str(b.end_time) : null);
      if (typeof end === "string") return error(end, 409);
      const t = { id: nextId(), title: str(b.title).trim(), due_date: str(b.due_date), due_time: b.due_time ? str(b.due_time) : null as string | null,
        end_date: end[0], end_time: end[1],
        assignee: DEMO_MEMBER, visibility: b.visibility === "public" ? "public" as const : "private" as const, status: "open" as const,
        source: "local" as const, read_only: false, light_reminder: b.light_reminder === true && !!b.due_time,
        light_area_ids: b.light_reminder ? (b.light_area_ids as number[]) ?? [] : [], template_id: null as number | null, owner: DEMO_MEMBER };
      state.todos.push(t);
      return json({ message: `✅ 已新增待辦：${t.title}`, item: clean(t) });
    }
    m = p.match(/^todos\/(\d+)\/reopen$/);
    if (m && method === "POST") {
      const t = mine.find(x => x.id === Number(m![1]) && x.status === "done");
      if (!t) return error("❌ 找不到這筆已完成的待辦", 409);
      t.status = "open"; delete t.completed_at;
      return json({ message: `✅ 已改回未完成：${t.title}`, item: clean(t) });
    }
    m = p.match(/^todos\/(\d+)(\/complete)?$/);
    if (m) {
      const t = visible.find(x => x.id === Number(m![1]));
      if (!t) return error("❌ 找不到可操作的待辦，請重新查詢待辦清單後指定項目。", 409);
      if (m[2] && method === "POST") { t.status = "done"; t.completed_at = new Date().toISOString(); return json({ message: `✅ 已標記「${t.title}」為已完成` }); }
      if (method === "DELETE") {
        if (t.source === "notion" || t.read_only) return error(`❌ 「${t.title}」是外部行事曆的項目，請到原本的日曆上操作`, 409);
        state.todos = state.todos.filter(x => x !== t);
        return json({ message: `✅ 已刪除「${t.title}」` });
      }
      if (method === "PATCH") {
        if (t.read_only) return error(`❌ 「${t.title}」是外部行事曆的項目，請到原本的日曆上操作`, 409);
        if (b.light_area_ids !== undefined && !areaIds(b.light_area_ids)) return error("請選擇有效的提醒區域", 409);
        if (b.title !== undefined) t.title = str(b.title);
        if (b.due_date !== undefined) t.due_date = str(b.due_date);
        if (b.due_time !== undefined) t.due_time = b.due_time ? str(b.due_time) : null;
        if (b.end_date !== undefined || b.end_time !== undefined || !t.due_time) {
          const end = demoEnd(t.due_date ?? "", t.due_time,
            b.end_date !== undefined ? (b.end_date ? str(b.end_date) : null) : t.end_date,
            !t.due_time ? null : b.end_time !== undefined ? (b.end_time ? str(b.end_time) : null) : t.end_time);
          if (typeof end === "string") return error(end, 409);
          [t.end_date, t.end_time] = end;
        }
        if (b.visibility === "public" || b.visibility === "private") t.visibility = b.visibility;
        if (typeof b.light_reminder === "boolean") t.light_reminder = b.light_reminder && !!t.due_time;
        if (Array.isArray(b.light_area_ids)) t.light_area_ids = b.light_area_ids as number[];
        if (!t.light_reminder) t.light_area_ids = [];
        if (b.repeat) t.template_id = addRule(t.title, b.repeat as Row, t);
        return json({ message: `✅ 已更新「${t.title}」`, item: clean(t) });
      }
    }
    if (p === "todo-templates" && method === "POST") {
      if (!str(b.title).trim() || !b.rule) return error("事項與週期必填", 409);
      addRule(str(b.title), b, b);
      return json({ message: "✅ 已設定週期提醒" });
    }
    m = p.match(/^todo-templates\/(\d+)$/);
    if (m && method === "PATCH") {
      const t = state.templates.find(x => x.id === Number(m![1]) && x.active);
      if (!t) return error("❌ 找不到啟用中的週期提醒", 409);
      for (const key of ["title", "rule", "weekdays", "month_day", "interval_days", "due_time", "end_time", "visibility", "light_reminder",
        "light_area_ids", "start_date", "end_date"] as const) if (b[key] !== undefined) (t as unknown as Row)[key] = b[key] === "" ? null : b[key];
      t.summary = ruleSummary(t);
      const open = state.todos.find(x => x.template_id === t.id && x.status === "open");
      if (open) Object.assign(open, { title: t.title, due_time: t.due_time, end_time: t.end_time, visibility: t.visibility,
        light_reminder: t.light_reminder, light_area_ids: t.light_area_ids, ...(b.start_date !== undefined && { due_date: t.start_date }) });
      return json({ message: `✅ 已更新週期提醒：${t.title}` });
    }
    if (m && method === "DELETE") {
      const t = state.templates.find(x => x.id === Number(m![1]) && x.active);
      if (!t) return error("❌ 找不到啟用中的週期提醒", 409);
      t.active = false;
      return json({ message: `✅ 已停止週期提醒：${t.title}` });
    }

    // ── food ──
    if (p === "food" && method === "POST") {
      if (!str(b.name).trim()) return error("❌ 請告訴我食品的名稱", 409);
      state.food.push({ id: nextId(), name: str(b.name).trim(), quantity: Number(b.quantity ?? 1), unit: str(b.unit, "個"),
        expires_on: b.expires_on ? str(b.expires_on) : null, added_on: dateAt(0), added_by: DEMO_MEMBER,
        household_id: HOUSEHOLDS.some(h => h.id === b.household_id) ? b.household_id as number : state.household });
      return json({ message: "✅ 已新增" });
    }
    m = p.match(/^food\/(\d+)\/(restore|remove)$/);
    if (m && method === "POST") {
      const id = Number(m[1]);
      const f = state.used.find(x => x.id === id) ?? (m[2] === "remove" ? state.food.find(x => x.id === id) : undefined);
      if (!f) return error("❌ 找不到這項食品", 409);
      state.used = state.used.filter(x => x.id !== id);
      state.food = state.food.filter(x => x.id !== id);
      if (m[2] === "remove") return json({ message: `✅ 已刪除 ${f.name}` });
      const { consumed_at, ...back } = f as typeof state.used[number]; void consumed_at;
      state.food.push(back);
      return json({ message: `✅ 已放回 ${f.name}` });
    }
    m = p.match(/^food\/(\d+)$/);
    if (m) {
      const f = state.food.find(x => x.id === Number(m![1]));
      if (!f) return error("❌ 找不到這項食品", 409);
      if (method === "DELETE" || (method === "PATCH" && typeof b.quantity === "number" && b.quantity <= 0)) {
        state.food = state.food.filter(x => x !== f);
        state.used.unshift({ ...f, consumed_at: new Date().toISOString() });
        return json({ message: `✅ 已標記 ${f.name} 為已消耗` });
      }
      if (method === "PATCH") {
        if (b.name !== undefined) f.name = str(b.name);
        if (typeof b.quantity === "number") f.quantity = b.quantity;
        if (b.unit !== undefined) f.unit = str(b.unit);
        if (b.expires_on !== undefined) f.expires_on = str(b.expires_on);
        if (HOUSEHOLDS.some(h => h.id === b.household_id)) f.household_id = b.household_id as number;
        return json({ message: `✅ ${f.name} 已更新` });
      }
    }

    // ── lighting ──
    m = p.match(/^lighting\/areas\/(\d+)$/);
    if (m && method === "PATCH") {
      const a = state.areas.find(x => x.area_id === Number(m![1]));
      if (!a) return error("找不到這個照明區域", 404);
      if (b.display_name !== undefined) a.display_name = str(b.display_name).trim();
      if (b.room !== undefined) a.room = str(b.room).trim();
      if (typeof b.reminders === "boolean") a.reminders = b.reminders;
      if (b.is_default === true) state.areas.forEach(x => { x.is_default = x === a; });
      return json({ area_id: a.area_id, display_name: a.display_name, room: a.room, reminders: a.reminders, is_default: a.is_default });
    }
    m = p.match(/^lighting\/scenes\/([^/]+)\/recall$/);
    if (m && method === "POST") {
      const a = state.areas.find(x => x.scenes.some(s => s.id === m![1]));
      if (!a) return error("找不到場景", 404);
      a.on = true; a.brightness = m[1].endsWith("night") ? 20 : 80;
      if (a.color_control) { a.color_control.mode = "temperature"; a.color_control.kelvin = m[1].endsWith("night") ? 2200 : 4000; a.color_control.hs = null; }
      a.last_action = m[1];
      return json({ ok: true });
    }
    m = p.match(/^lighting\/([^/]+)\/(state|effect|notification)$/);
    if (m) {
      const a = state.areas.find(x => x.id === m![1]);
      if (!a) return error("找不到照明區域", 404);
      if (m[2] === "state" && method === "PATCH") {
        const c = a.color_control;
        const hs = b.hs_color, kelvin = b.color_temp_kelvin;
        if (hs !== undefined && kelvin !== undefined) return error("請選擇彩色或白光", 422);
        if (hs !== undefined && (!c?.color_count || !Array.isArray(hs) || hs.length !== 2 ||
          !hs.every(v => typeof v === "number" && Number.isFinite(v)) || hs[0] < 0 || hs[0] > 360 || hs[1] < 0 || hs[1] > 100)) return error("不支援的顏色", 422);
        if (kelvin !== undefined && (!c?.temperature_count || typeof kelvin !== "number" || !Number.isInteger(kelvin) ||
          c.min_kelvin === null || c.max_kelvin === null || kelvin < c.min_kelvin || kelvin > c.max_kelvin)) return error("不支援的色溫", 422);
        if (typeof b.on === "boolean") a.on = b.on;
        if (typeof b.brightness === "number") a.brightness = Math.max(1, Math.min(100, b.brightness));
        if (c && Array.isArray(hs)) { c.mode = "color"; c.hs = [hs[0], hs[1]]; c.kelvin = null; }
        if (c && typeof kelvin === "number") { c.mode = "temperature"; c.kelvin = Math.round(1000000 / Math.round(1000000 / kelvin)); c.hs = null; }
        return json({ ok: true });
      }
      if (m[2] !== "state" && method === "POST") { a.last_action = str(b.effect ?? b.notification); return json({ ok: true }); }
    }

    // ── theater ──
    if (p === "theater/flags" && method === "POST") {
      for (const key of ["kef_link", "tv_screen_auto", "tv_avr_sync"] as const) if (typeof b[key] === "boolean") state.theater.flags[key] = b[key];
      return json({ agent_id: "home_assistant", success: true, flags: state.theater.flags });
    }
    return error(`測試模式尚未模擬：${method} ${path}`, 501);
  }

  return {
    snapshot: () => structuredClone(state),
    async handle(request: Request) {
      if (request.signal.aborted) throw request.signal.reason;
      const response = await dispatch(request);
      if (response.ok && request.method !== "GET") {
        const kind = kindOf(new URL(request.url).pathname.replace(/^\/api\/hb\//, ""));
        if (kind) revisions[kind]++;
        persist(structuredClone(state));
      }
      return response;
    },
  };
}

const RULE_NAME: Record<RecurrenceRule, string> = { daily: "每天", weekly: "每週", monthly: "每月", quarterly: "每季", half_yearly: "每半年",
  yearly: "每年", every_n_days: "每幾天" };
function ruleSummary(t: { rule: RecurrenceRule; interval_days: number | null; due_time: string | null; end_time: string | null }): string {
  const name = t.rule === "every_n_days" ? `每 ${t.interval_days ?? 1} 天` : RULE_NAME[t.rule] ?? t.rule;
  return `${name}${t.due_time ? ` ${t.due_time}${t.end_time ? `–${t.end_time}` : ""}` : ""}`;
}

const DEMO_CAMERAS = "/api/demo-cameras";

/** The camera gateway as the page sees it, with a drawn room instead of a picture. */
function demoCamera(path: string, form: URLSearchParams, state: DemoState): Response {
  if (path === `${DEMO_CAMERAS}/view/enter`) return json({ token: "demo", cameras: [{ id: "one", name: "客廳" }, { id: "two", name: "玄關" }] });
  if (path !== `${DEMO_CAMERAS}/view/frame`) return error("測試模式尚未模擬", 501);
  if (state.scenario !== "normal") return error("no fresh picture", 503);
  const now = new Date(Date.now() + 8 * 3600_000).toISOString().slice(11, 19);
  const [wall, floor] = form.get("camera") === "two" ? ["#8C9A94", "#6E6250"] : ["#B9B3A4", "#8D7558"];
  const x = 120 + Math.round((Date.now() / 60) % 700);
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" width="1152" height="648" viewBox="0 0 1152 648">
    <rect width="1152" height="648" fill="${wall}"/><path d="M0 430H1152V648H0Z" fill="${floor}"/>
    <rect x="160" y="90" width="300" height="190" fill="#DCE9F2"/><path d="M620 330h380v130H620z" fill="#5E6B72"/>
    <circle cx="${x}" cy="360" r="34" fill="#2F3A40"/><rect x="${x - 40}" y="396" width="80" height="170" rx="36" fill="#2F3A40"/>
    <text x="40" y="70" font-family="sans-serif" font-size="40" fill="#fff">模擬畫面 ${now}</text></svg>`,
    { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" } });
}

/** Pass non-API framework/assets traffic through; all API traffic is sandboxed. */
export function demoFetch(simulator: ReturnType<typeof createSimulator>, origin: string, original: typeof fetch): typeof fetch {
  return async (input, init) => {
    const target = input instanceof Request ? input.url : String(input);
    const url = new URL(target, origin);
    if (url.origin !== origin) return error("測試模式禁止外部 fetch", 403);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      const request = input instanceof Request ? new Request(input, init) : new Request(url, init);
      // Optional: sessionStorage "demo-latency-ms" delays every API answer, to judge how the pages
      // behave over a slow phone connection (the live API is in the US). Unset, answers are immediate.
      const latency = typeof sessionStorage === "undefined" ? 0 : Number(sessionStorage.getItem("demo-latency-ms") || 0);
      if (latency > 0 && latency <= 10_000) await new Promise(resolve => setTimeout(resolve, latency));
      return simulator.handle(request);
    }
    return original(input, init);
  };
}

/** The same rules as HomeButler's check_end, simplified for the demo: [end_date, end_time] or the error. */
function demoEnd(day: string, at: string | null, endDay: string | null, endAt: string | null): [string | null, string | null] | string {
  if (!endDay && !endAt) return [null, null];
  if (!at) {
    if (endAt) return "❌ 要先有開始時間才能設結束時間";
    return endDay && endDay > day ? [endDay, null] : "❌ 結束日期要在開始日期之後";
  }
  if (!endAt) return "❌ 跨日的待辦也要有結束時間";
  if (`${endDay ?? day} ${endAt}` <= `${day} ${at}`) return "❌ 結束要在開始之後";
  return [endDay && endDay !== day ? endDay : null, endAt];
}
