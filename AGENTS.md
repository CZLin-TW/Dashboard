# Dashboard 維護入口

這份檔案是**現況**與**約束**。歷史版本的逐版決定移到
[版本變更紀錄](docs/agents-history.md)，那裡按時間保留原始描述，不隨新版改寫。

**加新行為時請修正本檔的現況章節與 README 的原段落，不要在開頭追加新的版本章節。**
變更內容另外寫進版本變更紀錄與 [驗證紀錄](docs/verification.md)。

先讀 [系統導覽](https://github.com/CZLin-TW/home-butler/blob/main/docs/system-overview.md)
與 [驗證紀錄](docs/verification.md)。歷史實測需附日期／版本；模擬驗證不能寫成實機成功。

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

# 和 HomeButler 的連線（v2，2026-10 重寫）

- 瀏覽器只呼叫本站的 `/api/hb/<路徑>`，由 `src/app/api/hb/[...path]/route.ts` 轉給 HomeButler 的 `/v2/<路徑>`。
  能過去的路徑與身分列在 `src/lib/hb-rules.ts`：**預設拒絕**，遙控器（`role: remote`）只到裝置頁用得到的那幾條。
  新增功能時在那張表加一列；`proxy.ts` 對遙控器放行 `/api/hb/*`，實際的允許與否由那張表決定。
- 呼叫時帶兩樣東西，都只在伺服器端：Dashboard 自己的金鑰（`HOME_BUTLER_DASHBOARD_KEY`），以及代表誰在操作的短效簽章
  （`DASHBOARD_ASSERTION_KEY` 簽的 HS256，60 秒，成員用 LINE ID、遙控器用遙控器編號）。瀏覽器送來的同名標頭一律不轉。
  任一個沒設定就回 503，不會用空金鑰簽。
- 資料以編號操作（待辦、食品、排程、照明區域），不再用名稱或列號定位。型別在 `src/lib/api.ts`。
- 裝置頁一次一個請求（`/v2/devices`，只讀資料庫與 HA 最新狀態），每 7 秒重讀；「幾秒前更新」只在讀不到或資料過時才顯示（v1.81.0）。
  圖表歷史另一個請求（`/v2/history`），每 5 分鐘。
- `src/lib/devices.ts` 把裝置頁的回應整理成一個設備清單與各圖表要的序列；圖表元件本身沒改。
- **房間順序（v1.79.0）**：裝置頁回應的 `rooms` 是後端排好的房間清單（每戶一份、全家共用，存在 HomeButler 的 `rooms` 表；沒排過的房間依名稱接在後面）。
  前端只照它排（`byRoom`、`roomGroups`），**不要在前端另存順序**（例如 localStorage），否則每支手機各排一份、家人看到的不一樣。
  成員從右上角帳號選單的「房間順序」以上下鍵調整，存檔是 `PUT rooms/order`（只限成員）；不用拖曳，因為手機上捲動時容易誤觸。
  「房間」就是 HA 的區域，設備、燈與區域狀態都照它歸位；只有除濕機不在 HA，看試算表「智能居家」的位置（要和區域名稱完全相同）。改名後的房間會被當成新房間排在後面。
- Vercel 函式跑在 Portland（`vercel.json` 的 `regions`），靠近 Oregon 的後端。

# 空調控制與排程

空調目標一律整數 16–30°C。以 HA 為狀態來源；HA 斷線或上次指令未確認時顯示未知並停用控制，**指令結果未知不可自動重送**。
指令送出後 HomeButler 在 HA 確認後才回應，所以送出後重讀一次就是最新狀態，不需要輪詢猜測。
送出成功後要等重讀完成才清掉畫面上調整中的值（v1.79.2）；先清掉會在重讀回來前短暫顯示舊設定。

排程有兩種來源：`user`（家人建立）與 `auto_off`（HomeButler 依「智能居家」的「自動關機小時數／暫緩時段」在空調開機後建立的本輪關機）。
自動關機那筆可以改時間、改成別的動作（只限同一台空調）或刪除；刪除後這一輪不會補回。
失敗與待確認的排程留在列表上，只能「移除紀錄」，不能編輯或重送。

排程區的「自動關機」摘要來自裝置頁回應的 `auto_off`：後端對兩個儲存格的解讀、填錯的警告，以及「若現在開機會排在幾點關」。
預覽時間由後端計算，**不要在前端重算**；`autoOffSummary`（`src/lib/ac.ts`）只負責排字。設定仍只在試算表改。

# 已退役的功能

- v2 起舊的四十幾支 BFF 路由（`/api/devices`、`/api/todos`……）與夜燈退役後保留的 `/api/lighting/auto/**` 都已移除；
  舊客戶端在切換後重新整理即可。
- 待辦燈光提醒可複選照明區域（`light_area_ids`，照明區域的編號）。預設區域由照明區域的 `is_default` 決定。

# 區域狀態與資料新鮮度（v2.2.0）

房間標題右邊的溫度、濕度、CO₂、有沒有人來自裝置頁回應的 `areas`，每個 HA 區域一筆；要用哪些感測器、怎麼合成都在 HA 決定，Dashboard 不挑感測器。
值是 null 就不顯示那一項（沒有這種感測器，或現在讀不到）。四項各自點開自己的 24 小時：前三項是曲線（`/v2/history` 的 `areas`），
有沒有人是時間帶（`occupancy`，每次變化一筆，第一筆是期間開始時的狀態；null 是感測器斷線，畫斜紋，不能畫成沒人）。

- **有沒有人只給成員**：HomeButler 對遙控器不回 `occupied` 與 `occupancy`。兩者也都不寫進裝置的快取。歷史只留 7 天（使用者 2026-12-26 決定）。
- 設備在哪個房間以 HA 為準，Dashboard 不做編輯位置的功能（燈的「所屬房間」設定因此拿掉）。
- 回應裡舊的 `presence`、`sensors` 不再使用；歷史的 `sensors` 仍給除濕機的圖用。

`age_seconds` 加瀏覽器本次讀取後經過的時間判斷是否過期，不比較兩台電腦的絕對時鐘；
失敗、過期、unavailable 均顯示未知，不能把 false／0 與缺值混淆。

# 分戶（v2.0.0）

- 戶別由 HomeButler 決定有哪些、每人預設哪一戶（`GET /v2/households`）。Dashboard 只記「這個裝置目前看哪一戶」：
  `PUT /api/household` 寫進 httpOnly cookie，之後每個請求由伺服器端放進簽章，瀏覽器不能直接指定。
  選的那一戶不存在時，後端退回那個人的預設戶。
- 裝置頁與庫存跟著目前那一戶；**待辦跟著人，不分戶**。只有一戶時切換鈕不出現。
- **遙控器不能自己選**（使用者決定）：畫面只顯示戶名，`requestUser` 也擋下 `PUT /api/household`，簽章不帶戶別。
  之後的自動切換（例如依 Wi‑Fi 節點）是另一個設定同一個狀態的來源；讀不到訊號就停在最後那一戶。
- 非預設戶的 `automations` 是 null、`theater` 是 false，那一戶就不顯示自動化、劇院與監視器。

# 監視器與區域編輯

入口在 `ZONE_EDITOR_URL`（家中主機），私鑰是 `ZONE_EDITOR_SIGNING_KEY`；兩個環境變數缺一就整個關閉
（裝置頁回應的 `zone_editor` 由 `/api/hb` 依本站設定加上）。只給成員，遙控器在 `proxy.ts` 與 `requestUser` 各擋一次。

- **影像不經過 Dashboard、不儲存**：瀏覽器直接向家中主機拿，畫面只放在記憶體，離開頁面就丟掉（`lib/camera-view.ts`、`hooks/use-cameras.ts`）。
  裝置頁最上面一排小圖每 10 秒一張，點開後連續更新；頁面看不到時停止。使用者同意所有 LINE 登入的家人打開裝置頁就自動載入。
- **兩種票，不能互用**（`lib/zone-editor.ts`，ES256、60 秒、對方只收一次、不含使用者身分）：
  看畫面的票（`POST /api/cameras/ticket`，`use: view`）只能換到目前的畫面；
  編輯票（`/api/zone-editor/enter`，可帶 `camera`）302 到 `ZONE_EDITOR_URL/enter#ticket=…`，由監視器大圖的齒輪進入。
  票放在 fragment 或 POST 回應，不要改成 query 參數。
- **部署順序**：家中主機的閘道要先支援 `use: view` 才能部署這一版，舊閘道會把看畫面的票當成編輯票。
- 相機名稱來自家中主機的設定，不寫進這個公開 repo。
- 更早經雲端轉送的設計（`/vision` 頁、`/api/vision/v1/*`）2026-10-10 已移除，不要重建。

# 登入與 session 效期（v1.75.0）

只有兩種身分，兩條登入路，效期都是「有在用就延長」：

| 身分 | 怎麼登入 | 效期 | 資格（延長前向後端確認） |
| --- | --- | --- | --- |
| 成員（`role: member`） | 登入頁顯示六位數字，在 LINE 傳給管家 | 30 天 | `POST /v2/sign-in/member`：成員仍啟用 |
| 遙控器（`role: remote`，受限，只能用裝置頁；看不到監視器與有沒有人，也不能選戶別） | 登入頁「遙控器模式」輸入密碼 | 14 天 | `GET /v2/sign-in/remote/<編號>`：那台遙控器仍啟用 |

`role` 的值在 2026-10-23 之前叫 `kid`（兒童入口時代的舊名）；`jwt.ts` 讀到舊名一律當 `remote`，平板不必重登，下次延長時就換成新名。「平板看不到誰在哪個房間」由 HomeButler 的 `/v2/devices` 自己處理，Dashboard 不再過濾。原本另有經 LINE「配對兒童」取得受限身分的入口（`?kid=1`），
使用者 2026-10-11 決定移除，因為兩條路做同一件事、而且那條在 iOS 主畫面圖示下本來就不可靠。**不要加回來。**

延長做在 `/api/auth/me`：session 簽發超過 `SESSION_RENEW_AFTER`（一天）時確認資格再重簽。

- **三種結果要分清楚**：`active: true` 重簽；`active: false` 清 cookie 回 401；其他任何情況（連不上、5xx、404、格式不對）
  **兩者都不做**。不要把「無法確認」當成停用，那會讓後端一掛全家被登出；也不要在沒確認時延長。
- 延長不做在 `proxy.ts`：那裡每個請求都會經過，不適合打後端。
- 開著不重新整理的頁面靠 `use-user.ts` 的 `keepSessionAlive`（每 6 小時、或畫面切回前景時）再打一次 `/api/auth/me`。
  少了它，一直亮著的遙控器平板會在 14 天後於使用中被登出。它只把明確的 401 當成登出，網路錯誤不動畫面。
- 沒有簽發時間的舊 session（v1.75.0 之前簽的）視為需要重簽，下次載入就升級成新效期。
- 遙控器只改密碼不會讓已登入的失效，要取消那一列的「啟用」。session 裡記著遙控器編號（`remoteId`）；**沒有編號的遙控器 session（v2 之前簽的）在 `verifyToken` 就視為未登入**（`usable`），所以閘門直接導到登入頁、`/api/auth/me` 回 401 並清 cookie，不等每天一次的資格檢查。v1.79.1 之前只在那個檢查裡處理，前一天剛延長過的手機會停在讀不到資料的頁面、不會被要求登入（2026-10-22 實際發生）。
- 配對的瀏覽器密語（device_token）只放在 POST 內容裡，不出現在網址。
- 移除前由「配對兒童」簽的受限 session 同樣沒有遙控器編號，照上一條立即結束，請使用者改用密碼登入。
- 配對（`device-poll`）只簽成員；後端若回別的角色就拒絕，不降級處理。

# UI 開發與獨立測試模式

本專案已有可操作的模擬家庭，不需建立測試帳號或取得正式登入憑證。
新的 session 處理 UI、響應式排版或前端互動時，先讀 [測試模式說明](docs/demo-mode.md)，優先使用此模式驗證。

- 在不含正式 `.env.local` 或真實憑證的獨立 checkout 中執行 `npm ci`、`npm run demo`，開啟 `http://127.0.0.1:3001`；啟動器會設定 `DASHBOARD_DEMO_MODE=1`。
- 確認頁面頂端有「測試模式 · 模擬家庭」黃色列，再操作模擬設備。可切換正常、空資料、設備離線、API 失敗，或重設資料。
- 不要假設前一個 session 的本機伺服器、瀏覽器分頁或測試資料仍存在。需要時重新啟動；連接埠已占用時先確認服務身分，不要任意停止其他程序。
- 不移除正式環境的憑證來遷就 demo；改用獨立 checkout。不可用 query、cookie、通用密碼或修改正式登入流程來繞過驗證。
- demo 只驗證 UI 與模擬資料互動；不能據此宣稱真實家電、登入權限、後端排程或推播已通過測試。手機 viewport 檢查也不等於 iPhone Safari 實機測試。
- 測試模式模擬的是 HomeButler v2 經 `/api/hb` 的回應。新增或修改 API 資料格式時，同步更新 `src/lib/demo/fixtures.ts`、`src/lib/demo/simulator.ts` 與 `tests/demo.test.ts`；未知 API 應維持拒絕，不得退回真實後端。
- 修改 demo／API 契約後執行 `npm run test:demo`；程式變更依範圍執行 lint、build 與相關 UI 操作檢查。純文件修改不需重跑應用測試，也不 bump 版本。
- 推送前另用 `TZ=UTC npm run test:demo` 跑一次：Vercel 與 GitHub 都在 UTC，這台是台灣時區，與時間有關的測試可能只在這台會過（2026-12-25 v2.1.0 第一次推送因此沒部署成功）。

# 版本管理

`package.json:version` 是整個系統（Dashboard + home-butler）的**使用者體感版本** source of truth。

**bump 時機**：使用者**體感得到**的變化才 bump（新功能、UI/行為改動、會被察覺的 bug fix）。純 refactor、註解、文件、type 整理**不 bump**。快取格式版本獨立由 `query-store.ts:CACHE_SCHEMA` 管理；UI 版本更新不再清除相容快取，只有不相容資料格式才調整 CACHE_SCHEMA。

**bump 流程**（只動 Dashboard 一處）：
1. 改 `package.json:version`
2. commit、push 到 `main`
3. 完。home-butler 會在 runtime 透過 `/api/version` 公開端點撈最新值（1 小時 cache），LINE bot 自然同步——不需要也不應該再去動 home-butler。

`/api/version` 是 middleware whitelist 的公開端點，純粹回 `{ version }`，給 home-butler 後端用；前端自己用 `process.env.APP_VERSION`（`next.config.ts` 在 build-time 從 package.json 注入）。

本專案不使用 git tag / GitHub Releases；版本以 `package.json` 為準，git history 自己就是版本軌跡。

# 部署前的把關

Vercel 推 `main` 就建置並部署，**不會等 GitHub 的 CI**。所以 `vercel.json` 把建置指令改成先跑 lint 與 `test:demo`，
任何一項失敗建置就失敗，Vercel 保留上一版不動。測試用 `env -i` 在只有 `PATH`／`HOME` 的環境跑：
正式環境變數存在時有 18 項測試會失敗（它們假設那些變數不存在），而且測試也不該看得到正式金鑰。
新增測試時維持這個前提——不要讓測試依賴建置環境的變數。改文件也會觸發部署，但不停機、沒有會被清掉的狀態。

# Git push 環境差異

這個 repo 會被多種 harness 操作（本機 VS Code、claude.ai/code web UI 等）。
如果 `git push` 失敗、錯誤是認證相關（no credentials / permission denied / could not read Username），**立刻停下來，不要繞路**：

- 不要設 git credential helper、token、或改寫 remote URL
- 不要用 curl 打 GitHub API 繞過
- 不要改 SSH

如果當下環境有 GitHub MCP 工具（`mcp__github__*`），直接切過去用；沒有就回報「這個環境沒有 push 權限」由 User 處理。

# 資料快取與私人資料邊界

- `useCachedFetch` 透過 `query-store.ts` 共用同一使用者／網址的讀取與狀態；替換請求會取消前次，過期結果不能覆蓋新資料。失敗保留上次成功資料與時間，頁面上方顯示重試提示；首次失敗不記成成功空資料。
- 每一頁都把上次取得的資料存在這台裝置（依 LINE ID 與 `CACHE_SCHEMA` 分區，使用者 2026-10-26 決定），打開先顯示、背景再更新；存檔時拿掉裝置頁各區域的 `occupied` 與歷史的 `occupancy`（哪裡有人永遠不寫進裝置）。過期或失敗時標示並可重試。登出、跨分頁登出與私人端點 401／403 會清除身分和資料。
- **頁面不必先等「你是誰」**（v1.80.0）：版面在伺服器端讀 session，只把名稱類欄位經 `SessionProvider`（`use-user.ts`）交給頁面，頁面一載入就能讀快取、開始抓資料；`/api/auth/me` 照常在背景跑（延長、更新名稱），一回來就以它為準（含已登出）。之前每頁都要先等 `/api/auth/me` 來回一趟才開始，整頁卡在載入中。
- 載入後約 1.5 秒在背景預先讀裝置頁與待辦（一分鐘內讀過就跳過；遙控器只讀裝置頁），切過去就是新的。
- **別處的變動自己出現**（v1.91.0，HomeButler「同步：版本號＋通知＋定時對帳」）：`useRevisions`（`hooks/use-revisions.ts`）整個分頁共用一個檢查，畫面看得到時每 15 秒、切回來時馬上問 `/v2/revisions`（每類資料一個數字，不含資料，遙控器也能問），哪類變了才叫那一頁照原本的方式重抓。清單頁（todos、food）與裝置頁的燈（lighting）有用；其他設備每 7 秒重讀，不另外掛。之後若改成推送，只換這個檢查，頁面不用改。
- **兩頁的頁面本身也預先載好**（v2.0.3）：導覽的 `<Link prefetch>` 加上 `next.config.ts` 的 `staleTimes.static`（一天）。
  根版面讀 cookie，所以兩頁都是動態頁，Next 預設不預載也不留，每次切換都要等一趟伺服器（約 0.3 秒）。能留這麼久是因為頁面本身不含資料，
  資料都走 `/api/hb`；**之後若在伺服器端把資料畫進頁面，要重新考慮這個時間**。
- 舊資料顯示時可以直接操作：冷氣送的是完整設定、紅外線只是按鍵、待辦以編號操作由後端檢查。**排程**的新增／編輯／刪除要等最新資料（`ScheduleSection` 的 `waiting`）。
- 誰能看哪些待辦由後端決定（自己的與公開的）；Dashboard 不再自己過濾，也不送任何「使用者是誰」的標頭，只送簽章。
- 部署順序先 HomeButler 再 Dashboard；回復時先退 Dashboard。
- `npm run test:demo` 執行 tests 目錄所有測試，含 query store、`/api/hb` 的白名單與簽章、登入延長（後端呼叫為 fake）。

# 畫面設計（v2.0.0）

使用者 2026-12-25 決定改成 Apple 家庭與 Apple 提醒事項的樣子。**只有兩頁**：裝置（`/devices`，打開就是它）與清單（`/lists`）。
首頁、天氣、釘選、獨立的照明頁都拿掉了，舊網址由 `next.config.ts` 導過去（`/food` 到 `/lists?tab=food`）。

- **頁框只有一個**（`components/layout/page-frame.tsx`）：大標題，右上是戶別切換與圓形帳號選單（房間順序、登出、版本號）。
  導覽是一顆膠囊：手機在下方、電腦在上方中間；遙控器只有裝置頁，所以沒有導覽。
- **裝置頁依房間分區**，房間標題右邊是區域狀態（溫度、濕度、CO₂、有沒有人，沒有的不顯示），各自點開 24 小時圖，沒有另外的感測器方塊；燈放在自己的房間裡，不分房間的放最上面。
  後面依序是自動化、電腦，沒有內容的整段不顯示。
- **方塊**（`components/ui/tile.tsx`）：圓形圖示、名稱、狀態。開著的是白底、關著的是暗底；有狀況時文字與圖示變色，收起來也要看得出異常。
  **點圖示不會開關**（使用者不喜歡）：點方塊的任何地方都是打開面板。
- **面板**（`components/ui/panel.tsx`）：從方塊的位置放大，點空白處關閉；右下齒輪是細部設定（排程、自動關機、除濕規則、燈的名稱）。
  冷氣改完要按「送出設定」才送（使用者決定，因為 SwitchBot 每次都是完整設定）；燈與其他設備直接生效。
  - **內容直接放在深色面板上，不要再包一張白卡**；每個面板有一個主角（大數字、滑桿、轉盤），其餘往下排。溫濕度、CO2、有沒有人共用 `area-panel.tsx`。
    並排的現在值用 `Stat`（`ui/panel.tsx`）；型號、版本、記錄這類平常不看的放齒輪。
  - **圖表固定高度，不拉滿手機畫面**（使用者決定：拉滿比例很怪），面板不夠高時才縮。尺寸與線條樣式只在 `chart-frame.tsx`，各圖共用。
  - 手機是整個畫面；**電腦上的高度由內容決定**，到上限才在裡面捲動（監視器照畫面比例）。圖表類用 `width` 給寬一點。
- **清單頁**照提醒事項：最上面「待辦」「庫存」兩個大方塊切換，不做更多分類；直接在列上新增，Enter 存了接下一筆；點一列打開詳細頁。
  圓圈是完成／用完，七天內可以放回；庫存的「刪除」是輸入錯了，與用完不同。
- **疊層都用 `hooks/use-overlay.ts`**：Esc 只關最上面那一層，捲動鎖到最後一層關掉才放開。不要在個別元件自己聽 Esc。
- **面板高度不夠時先縮滑桿或轉盤這類大控制項**，不要讓按鈕區被壓扁：可捲動的區塊在 flex 裡會第一個被縮，看起來像被切掉。改面板時用 375×667 與 390×780 看一次。
- **手機的狀態列**（`components/ui/status-bar.tsx`）：主畫面 App 的時間、電量那一條不屬於網頁，疊層蓋不到，所以打開時改 `theme-color`、關掉還原，
  後面的頁面變暗用時間（`STATUS_FADE`）漸變，面板的顏色則照面板上緣的位置（`useStatusCover`）：到頂才變、離開就還原。照時間變會在收合時留下一條深色帶。
  新的全螢幕疊層要呼叫 `useStatusBar`，會移動到頂的再加 `useStatusCover`；換頁時 Next 會換掉 `theme-color` 標籤，要現找、不要留著。改了面板底色，`STATUS` 的顏色要跟著改。桌面瀏覽器與模擬器看不到效果，要在 iPhone 上確認。
- **App 圖示**的原稿是 `docs/icon.svg`，`public/icons/` 的四張 PNG 由它輸出：`apple-touch-icon` 與 `icon-maskable-512` 要滿版、不透明、不切圓角（手機自己會切），
  另外兩張切好圓角、角落透明。iPhone 已加到主畫面的不會自己更新，要刪掉重加。
- 正常時不顯示「由 HA 管理」「幾秒前更新」這類說明，只在異常時出現。

使用者看過後不採用、不要再提：首頁的狀態膠囊、常用設備與釘選、電腦側邊欄、待辦分類篩選、照片背景、兩戶庫存混在一起、戶別放進帳號選單。

# 待辦的時間、來源與重複

使用者 2026-12-02 要「同一件事在 HB、LINE、Dashboard、Google、Notion 看到的時間一樣」。待辦有可選的 `end_date`、`end_time`（規則在 HomeButler 的 `check_end`，Dashboard 不另外驗證，錯誤照後端的訊息顯示）：

- 顯示用 `todoSpan`（`lib/types.ts`）：14:00／14:00–16:00／22:00 → 12/10 06:00／→ 12/26，與後端的 `show_span` 同一套寫法，不要各寫一套。
- 有結束的待辦：進行中算「今天」，過了結束才算過期（`todoUrgencyOf`），與 LINE 的逾時提醒一致。日期可以不填。
- 只改開始、沒動結束就不送結束，後端讓結束跟著移、長度不變。
- 來源不是自己建的就在那一列標「Google」或「Notion」；Google 的可以編輯，Notion 的只能完成。
- 重複在詳細頁選：新增時建一條規則（`POST todo-templates`），既有的待辦用 `PATCH todos/{id}` 帶 `repeat`。
  規則本身也可以修改（`PATCH`）與停止（`DELETE`，清單上那一筆留著）。畫面上的選法與後端規則的對照在 `lib/recurrence.ts`，摘要文字由後端寫好。

# 「自動化」區塊（v1.76.0）

裝置頁原本的「劇院」區塊改名為「自動化」：在背景依規則自己動作的東西都放這裡，目前是 Home Assistant 卡、劇院 Agent 卡與電子相框（v2.1.0）。
用意是家人看到某個東西自己動了，只有一個地方要找（使用者 2026-10-11 的決定；區塊名稱用「自動化」而不是「Agent」，因為後者是開發用語）。

- 各是一個方塊（家庭自動化、劇院連動、電子相框），點了在面板裡看完整內容；有狀況時方塊變紅。
- **Home Assistant 卡**（`automation-panel.tsx`）的方塊一直都在（非預設戶除外），資料來自裝置頁回應的 `automations`：最近的執行記錄與全部規則的上次執行時間。
  空清單一定要說明原因（後端未設定／HA 未勾選分享／HA 離線／HA 重啟後還沒執行過），不能讓「沒接上」看起來像「今天沒事發生」。
- **Home Assistant 卡純顯示。** 後端沒有改動自動化的路徑，`hb-rules.ts` 也沒有。之後若要加「暫停／恢復某條規則」的開關，位置預留在規則清單每一列右側；
  那是開關不是編輯，但仍要走後端的白名單指令，不是讓 Dashboard 直接碰 HA。
- 遙控器看得到這張卡；有沒有人仍然只給成員。
- **電子相框**（`frame-panel.tsx`、`lib/eink-frame.ts`）：每天幾點把天氣預報換上去。資料是裝置頁回應的 `frame`，`null` 就沒有方塊（HA 沒設定相框，或目前看的不是預設戶）。
  存檔是 `PUT frame`（只限成員，遙控器只能看），一次送開關與全部時間。圖由後端畫、HA 備好，相框自己醒來拿，Dashboard 不碰相框。
  - 開關按了就存；時間先記在畫面上，按「儲存時間」才送，因為手機的時間滾輪每轉一格就回報一次。
  - 大字是下次更新的時間；約好的時間已經過了就顯示「—」。
  - 相框睡著時收不到新的時間，會先照舊的時間醒來一次；只有這種時候才顯示那一行說明。
  - 沒按時更新、電量低於 20% 時方塊變紅，門檻與後端發 LINE 的相同。
- 劇院卡的顯示規則沒有變，只是從自己的區塊搬進這個區塊（見下一節）。

# 劇院整合

- 劇院 summary 已使用共用 query store；保留上次資料、顯示過時／離線，不再另建版本專用快取。開關写入期間鎖定，完成後替換讀取以免舊輪詢蓋回設定；不以反向值假裝回復。
- `health` 與設備 `stale` / `updated_at` 等都是可選欄位，需相容舊版 theater-agent。區分 API 離線、設備狀態過時、Apple TV 心跳與畫面恢復重試。
- **劇院卡掛在哪由 `agent_id` 決定**：對上某台 PC 的 hostname 就接在那台電腦的面板底部（走 PC agent），
  否則是「自動化」裡獨立的「劇院連動」方塊（`agent_id = home_assistant`，即 `THEATER_VIA_HA=true`，或 PC agent 已移除）。
  UI 只認 `agent_id`，不需要知道後端走哪條。**不要把劇院區塊改回只掛在電腦卡上**——
  PC agent 一拿掉劇院控制就會整組消失，v1.58.1 修的就是這個。
- **讀不到又沒有快取時仍然要畫出這張卡**，內容換成錯誤訊息與重新整理鈕。靜靜不渲染會讓
  「中繼壞掉」和「這個家沒有劇院」長得一模一樣；實際發生過，症狀是切換 `THEATER_VIA_HA`
  之後整個區塊消失、畫面上沒有任何線索。
- 面板（`theater-panel.tsx`）放電視與 AVR 狀態、三個開關；正常時沒有其他文字，有異常才逐條寫出並出現重新整理鈕。
  兩個程式的版本與記錄在齒輪，**版本要一直看得到**（服務曾停在兩個月前的版本，畫面上沒有線索）。
- Theater Agent 的 T1–T7 與現有八項架構清單分開。它在私人 repo，勿把其金鑰、配對或設備設定複製到 Dashboard。
- Mac 主機遷移只需 HA 本地整合改址；Dashboard 不保存劇院 LAN 位址，也不需為新主機建立 PC 卡。Windows 僅回報指標時，其在線狀態不再代表劇院健康。

# 電腦指標

面板（`computer-panel.tsx`）使用既有 heartbeat/status 契約：標題是 hostname（fallback IP），大數字是現在的 CPU、GPU 使用率（Mac 另有溫度，Windows 的溫度寫在各自下方），離線或缺少時顯示「—」，不把舊值當成現在。記憶體壓力與 RAM 只看圖；型號與位址在齒輪。數字旁的色點就是圖上的線色（`PC_COLORS`）。有 memory_pressure 的 Mac 在百分比圖畫連續 pct（0–100）折線，與 CPU/GPU 共用固定系列顏色；折線看不出系統等級，所以只有在線且 level 為警告／嚴重時才多一行文字提示，正常、未知或離線不顯示，不能由三級狀態虛構百分比。Windows／舊 agent 的 RAM 畫在同一張圖。缺少指標顯示「—」；無溫度歷史不畫溫度圖。Mac 的數據 2026-10-27 起由 HA 讀取家中主機的只讀小服務（home-butler `agent/mac_metrics_server.py`，內含 `macos_metrics.py` 的採樣），經 HA 轉給 HomeButler；卡片與資料格式不變。Mac 的 CPU／GPU 在同一顆晶片上，所以只顯示一個溫度：取 smc_temperature.tcmb_c（2026-10-09 在 M6 Mac mini 以負載測試確認它是整顆晶片的最高點，CPU 或 GPU 滿載都會跟著升；Apple 未公開此感測器），空值「—」。有 smc_temperature 的電腦 CPU／GPU 不各自顯示溫度，溫度圖只畫單一 SoC 線；tcmz_c 不使用。Windows 仍用 cpu_temp_c／gpu_temp_c。SoC 溫度與記憶體壓力的 24h 歷史自 2026-10-11 起由後端寫進試算表，後端重啟後會讀回（之前只留記憶體、重啟歸零）。整機功耗（v1.78.0，2026-10-18）：Mac 的 heartbeat 帶 `system_power_w`（SMC 的 PSTR，瓦，每分鐘取約一秒平均）。**卡片的圖分兩層**（使用者決定）：使用率與溫度一直顯示；其他圖按「更多圖表」才畫，打開時捲到看得見，目前只有「整機功耗 (W)」一張，以後新增的圖也放這裡，不要再疊到既有圖上或用副座標軸（v1.77 曾把功耗畫在溫度圖的右軸，線互相遮蓋，已改掉）。按鈕只在有內容時出現，Windows 卡沒有。功耗圖 Y 軸 0 起、上限至少 10 W 往上取 5 的倍數。歷史同樣寫進試算表（`system_power_w` 欄）、重啟後讀回。Demo 提供連續數值及三種系統狀態的假資料。**背景服務**（v1.86.0，2026-10-29）：Mac 的 `current.watchdogs` 是家中主機 `~/Services/watchdogs/status --json`，經 HA、HomeButler 原樣轉來（使用者 2026-10-26 擔心忘記這些服務存在）。面板在圖上方一行摘要：全部正常只寫數量，有服務暫停或沒在跑就直接點名；點了進齒輪，列出每一個（中文名稱與作用在 `lib/computer.ts` 的 `WATCHDOG_INFO`，不認得的照原名）與上次動手的時間。收合的方塊在有狀況時也變琥珀色並點名，優先於記憶體壓力。電腦離線時狀態一律未知（資料是舊的）。不顯示記錄原文（`last_line` 是英文記錄，且可能含區網位址）。
