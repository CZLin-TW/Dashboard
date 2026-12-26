## 2026-12-27 v2.3.2：換 App 圖示

原本的圖示（白底、房子加閃電）是 v1.34.0 的，圖裡自己畫了圓角框和灰邊，手機再切一次圓角就變成框中框。畫了四款，使用者選 A：暖白底、深藍房子、一扇亮黃的窗。沒採用的：藍灰到棕灰的夜色、彩色方塊組成的房子、亮藍底加開關。

## 2026-12-26 v2.3.1：狀態列跟著面板的位置變色

使用者傳了 iPhone 錄影，在意的是動畫的銜接感。逐格量：收合時面板一離開頂端，底下已是淺色頁面，狀態列還是深色，約 0.2 秒才追上，看起來像一條深色帶留在上面；展開時面板到頂了，狀態列慢 3～4 格。原因是 v2.0.4 讓它照時間變色。改成兩層：頁面變暗照時間，面板的顏色照面板上緣的位置。

錄影裡另外看到、沒有改的：平常 iOS 的狀態列是透明的，色條一出現就變不透明，捲到時間後面的那一列會消失，關完再出現。使用者不在意；要改的話讓色條一直都在。時間與電量的字色由 iOS 控制，會慢一點。

## 2026-12-26 v2.3.0：每個面板的樣子一致

使用者覺得空調、燈的面板完成度不錯，溫濕度、自動化、電腦卻像「展開一個面板、上面再畫一個面板」。拿掉中間那張白卡，內容直接放在深色面板上，每個面板一個主角。

- 溫度、濕度、CO₂、有沒有人、自動化、電腦、劇院、相框都改了；平常不看的（型號、位址、每個背景服務、劇院的版本與記錄、全部規則）移到齒輪。
- 電腦上面板的高度由內容決定，不再是固定大小。
- 手機上的圖固定高度。一度拉滿整個畫面，使用者覺得比例很怪。
- 電腦的大數字離線時顯示「—」，之前是最後一次的舊值。

## 2026-12-26 v2.2.0：區域狀態放到房間標題，感測器方塊拿掉

使用者要的是「這個空間現在怎樣」，不是一顆顆感測器。房間標題右邊改成溫度、濕度、CO₂、有沒有人，各自點開自己的 24 小時圖；有沒有人原本只有當下，現在有一整天的時間帶。感測器怎麼合成一個區域的值在 HA 決定，經 HomeButler 的 `areas` 送來。

- 空間感測與環境感測兩段拿掉；亮度先不放（使用者決定）。
- 燈的「所屬房間」設定拿掉：位置只有 HA 一個來源，不在 Dashboard 另外編輯。
- 有沒有人的歷史只給成員、只留 7 天、不寫進裝置（使用者決定）。`CACHE_SCHEMA` 升到 5。
- 還沒做：點開的面板是深色底上再放一張白色圖表卡，使用者想改成只有一層。

## 2026-12-26 v2.1.1：手機照明面板的場景不再被切掉

使用者回報。滑桿的高度是固定的，場景多、螢幕不夠高時，只有可捲動的場景區會縮，最後一排就被切掉一半。改成先縮滑桿；手機面板上方的留白也縮小，場景名稱太長時折成兩行。demo 的客廳固定有五個場景，之後改版看得到這種情況。

## 2026-12-25 v2.1.0：「自動化」多了電子相框

使用者有一台彩色電子墨水相框，想每天早上 6 點與晚上 8 點自動換上天氣預報，並在「自動化」用一張卡片控制。圖由 HomeButler 畫，相框由 Home Assistant 接手（HA 是唯一的設備層），Dashboard 只有設定與狀態。之後相框要顯示別的東西，加在同一個面板裡。

## 2026-12-25 v2.0.5：捲動後切換頁面，膠囊底色不再從下方飛上來

使用者回報。底色原本用 motion 的 `layoutId`，它以整頁座標計算起點，捲動後換頁、頁面回到最上面時，差掉的距離被當成要滑的路。改成同一塊底色用 CSS 左右平移。

## 2026-12-25 v2.0.4：狀態列跟著面板漸變

使用者覺得展開與收合時最上面那塊有違和感：狀態列一下子就變成深色，面板約 0.3 秒後才放大到頂，收合時也一樣。改成和背景變暗同步漸變（參考 Silk 這個網頁面板套件的做法）。如果 iPhone 上還是不順，退路是手機的面板不做到頂，留在狀態列下方。

## 2026-12-25 v2.0.3：切換裝置與清單不用等

使用者覺得兩頁切換有點慢。每次切換都要等伺服器回應，因為兩頁都是動態頁，Next 預設不預載。改成打開後先在背景載好另一頁並留一天。

## 2026-12-25 v2.0.0：重新設計成兩頁，加上戶別與監視器

使用者想要 Apple 家庭與 Apple 提醒事項的樣子，先做試樣、談定再做正式版。重點：

- 只剩「裝置」與「清單」兩頁。首頁、天氣、設備釘選與獨立的照明頁拿掉（使用者覺得首頁與天氣意義不大），舊網址會轉到新的位置。
- 裝置照房間排成方塊，點方塊從原地放大成面板；細部設定收在齒輪後面。沒採用的：點圖示直接開關、冷氣改完自動送出（保留「送出設定」）。
- 清單可以連續打字新增，完成七天內能放回；重複規則可以修改。庫存「用完」就是完成，刪除只給輸入錯誤。
- 戶別由 HomeButler 記在每個登入的裝置上；遙控器只顯示戶名、不能自己選。庫存可以選放在哪一戶。
- 監視器畫面由瀏覽器直接向家中主機的閘道拿，Dashboard 只簽通行票；LINE 登入的家人才有，遙控器沒有。

需要先部署 HomeButler 與 Floor Presence 的閘道，再部署 Dashboard：舊閘道會把看畫面的票當成編輯區域的票。

## 2026-12-02 v1.92.0：重複待辦也有時段

v1.90.0 讓一次性的待辦可以有結束，HomeButler 自己的重複規則卻沒有，使用者認為這是缺口，比速度優化先做。新增重複待辦時可以填每次的結束時間（HomeButler `b20c41e`），產生的每一筆都帶時段，摘要寫「每週一 09:00–10:00」。

## 2026-12-02 v1.91.0：別處的變動自己出現

使用者在 Google 日曆改了待辦，HB 一分鐘內就同步了，但 Dashboard 的待辦頁要重新整理才看得到。討論整個系統的同步後定案「版本號＋通知＋定時對帳」（HomeButler `AGENTS.md` 同名一節）：HomeButler 每類資料一個版本號，Dashboard 每 15 秒問一次，哪類變了才重抓；待辦、首頁、庫存、照明頁都適用，家人改的、LINE 改的、Google 或 Notion 同步進來的都會自己出現。真正的推送之後再說（換掉檢查就好）。

## 2026-12-02 v1.90.0：待辦的時段與跨日

使用者要「使用體驗統一」：Google、Notion 的行程有時段、可以跨日，待辦只有開始時間，同一件事在不同地方看起來不一樣。待辦加上可選的結束時間與結束日期（HomeButler `ae86538` 先上線），Dashboard 顯示時段、新增與編輯可以填；過期改成看結束；Google 日曆同步進來的待辦標「來自 Google 日曆」。HomeButler 自己的重複規則先不加時段（使用者同意）。另外設 `agentRules: false`，`next dev` 不再改寫 `AGENTS.md`。

## 2026-11-21 v1.89.0：濕度上限也分日夜

使用者回報三台除濕機都很少啟動。查 HA 最近 7 天：11/19 寒流後室溫 22–25°C，露點換算的濕度都高於上限，目標整天停在 65%，主臥白天一直 62–64%、到不了開機的 67%。濕度上限改成日間／夜間各一（預設日間 60%、夜間 65%，使用者同意），選項加上 50%。「目前由哪條線決定」會寫出是日間或夜間的上限。

## 2026-11-15 v1.88.0：露點分日夜、加濕度上限，拿掉自訂分時

使用者看了 v1.87.0 的目標，覺得大多比自己習慣的低很多，而且晚上沒有不同的門檻。討論後定案（使用者同意建議）：「露點（日夜）」有日間露點（預設 18°C）、夜間露點（19°C，可選「只看上限」）、夜間起迄（23:00–07:00）與濕度上限（65%，防霉與塵蟎：牆面比室溫冷，表面濕度比感測器高，冬天主要靠這條）。每個時刻的目標＝當時段露點換算成室溫下的濕度，與上限取低者；沒有室溫就只看上限。卡片寫出目標由哪條線決定，趨勢圖仍是兩條虛線，按每個時間點的室溫與時段算。「自訂（分時）」拿掉（原本在試算表的分時曲線不再讀取），原本用它的除濕機改成露點模式的預設值。設定存在 HomeButler，不在試算表。

## 2026-11-15 v1.87.0：除濕機自動模式可選「露點 17°C」

使用者想要一個隨季節與天氣合理的濕度目標。相對濕度會隨室溫變（同樣的空氣，室溫越低讀數越高；除濕機運轉時把房間加熱，讀數變低卻沒有真的除到水），露點只看空氣裡有多少水，所以目標選單多一個「露點 17°C」（超過就開始覺得悶）。規則在 HomeButler 比較露點（17.5 開、16.7 關）；卡片寫出依目前室溫換算的建議濕度（「目標 露點 17°C（現在約 58%）」與 24／26／28°C 的換算），濕度趨勢圖的兩條虛線改成隨每個時間點的室溫換算（使用者選的呈現方式），讀法不變。換算公式與 HomeButler `dehumidifier/rules.py` 共用常數（`src/lib/dehumidifier.ts`）。選項只放一個數字，覺得太乾或太悶再改。

## 2026-10-29 v1.86.0：電腦卡片顯示背景服務

使用者 2026-10-26 擔心忘記 Mac mini 上那些默默在跑的看門狗與轉送服務。Mac 的回報本來就帶著它們的狀態（經 HA、HomeButler 原樣轉來），只是卡片沒顯示。卡片在圖上方加一行摘要（全部正常只寫數量、有狀況直接點名），點開列出每一個的名稱、作用、狀態與上次動手的時間；有狀況時收合的方塊也變琥珀色並點名。電腦離線時一律「狀態未知」。

## 2026-10-28 v1.85.0：待辦與庫存每列回到兩行

手機上每列右邊同時有私人／公開標籤、編輯、刪除，標題與日期被擠成三四行。私人／公開移到日期那一行（私人藍字、公開灰字），日期今年只寫月日；編輯與刪除在手機上收進「⋯」，點了在那一列下面出現；寬螢幕照舊直接顯示圖示。

## 2026-10-28 v1.84.0：各頁標題統一

各頁標題原本有三種：首頁的問候加大字、待辦與庫存的中字加圖示、裝置與照明的灰色小字。改成同一個元件：與首頁同大小的大字標題、右邊放主要按鈕；標題改成與導覽列同名（待辦清單→待辦、照明控制→照明）。

## 2026-10-28 v1.83.0：照明頁改用小方塊

照明頁每個區域原本是一直展開的大卡（兩個區域約 2.5 個手機畫面），和裝置頁改之前同一個問題。改成與裝置頁同一套：每區一個小方塊（開著的琥珀色，寫亮度與色溫），點了才展開；面板裡電源改成滑動開關，電源與亮度、光色、場景與特效各一組。使用者決定方塊上不直接開關燈。

## 2026-10-28 v1.82.0：展開後的面板與方塊同一套風格

使用者覺得 v1.81.0 的方塊點開後，面板還是舊樣式、很突兀。面板標題改成放大的方塊（同色圓形圖示與狀態），✕ 收合；控制改成圓角淺底的設定列與 iOS 式開關；冷氣改成大字溫度加兩顆圓鈕，「送出設定」只在有改動時出現（之前一直有一顆灰色「未變更」）；紅外線按鈕改成三欄按鍵。面板內的狀態行與標題重複，改成只在送出中顯示。

## 2026-10-27 v1.81.0：裝置頁與首頁改用小方塊

使用者反映裝置頁要花時間找要控制的東西、資訊佔太多版面，但不想另開頁面。先做成首頁那種直立大方塊，使用者覺得不好看；參考 Apple 家庭、Google Home、HA 的 Tile 卡與 Mushroom 卡後改成橫向小方塊：在運轉的實心上色、關著的透明外框，點了在那一排下面展開完整控制。房間標題加溫濕度與有人／無人膠囊；空間感測、環境感測也改成小方塊（圖表點了才展開）；自動化、電腦各收成一行摘要，異常時變紅。只在異常時顯示的說明文字：「由 HA 管理」「IR 為單向發送」「幾秒前更新」「釘選最多 4 個」。首頁「常用設備」換成同一套小方塊，原本的大方塊移除。手機上的裝置頁（demo 5 台設備）由約 7 個畫面縮到不到 2 個。

## 2026-10-26 v1.80.0：每一頁打開就有內容

原本每一頁都要先等 `/api/auth/me`（台灣到美國一趟）才知道是誰、才拿得出快取、才開始抓資料，待辦／首頁／裝置頁又刻意不存快取，所以整頁卡在載入中。改成：版面把伺服器端讀到的身分交給頁面；每頁的上次資料都存在裝置上（裝置頁不存 `presence`）；載入後背景預讀裝置與待辦；照明頁改用共用快取；待辦、食品頁有舊資料時不再顯示「載入中」；排程操作等最新資料。demo 每個回應延遲 400 毫秒量測，重新打開到內容出現：首頁、裝置、待辦、食品約 1.4 秒 → 約 0.12 秒，照明約 0.9 → 0.13 秒；第一次打開（無快取）食品約 1.4 → 0.9 秒。demo 同時改成重新整理時保留快取，並可用 `demo-latency-ms` 模擬延遲。

## 2026-10-26 v1.79.2：送出空調設定時不再閃回舊值

成功後原本先清掉調整中的值再重讀整頁，重讀回來前會短暫顯示舊溫度（在 demo 加 0.8 秒延遲重現：顯示「送出中：26°C」約 0.4 秒）。改成重讀完成才清掉。失敗時照舊保留調整中的值。

## 2026-10-22 v1.79.1：舊的遙控器登入立即要求重新登入

v2 之前簽的遙控器 session 沒有遙控器編號，在新系統用不了。原本只在每天一次的資格檢查裡結束它，前一天剛延長過的手機因此停在讀不到資料的頁面，不會被導到登入頁（使用者回報）。改成驗證 session 時就把它當成未登入。

## 2026-10-22 v1.79.0：房間順序可以調整

裝置頁的房間原本依設備名稱碰巧排出順序，無法設定。使用者要求可以調整；討論後決定順序存在後端、全家共用一份（不是每支手機各存一份），由成員在裝置頁以上下鍵調整。裝置控制、環境感測與首頁快速控制的設備清單都照同一順序。需先部署後端（HomeButler 遷移 0009 新增 `rooms` 表）。

## 2026-10-11 v1.76.0：「自動化」區塊與 Home Assistant 卡

裝置頁的「劇院」區塊改名「自動化」，新增 Home Assistant 卡，顯示 HA 最近執行的自動化與全部規則（唯讀）。資料經 home-butler 的 HA 連線取得，HA 端要先裝 `home_butler` 1.8.0 並勾選分享。劇院卡搬進同一區塊，顯示規則不變。遙控器也看得到。

## 2026-10-11 v1.75.0：成員登入有在用就不過期、登入只需傳數字

使用者反映登入麻煩：每 7 天就要重登，還要在 LINE 打「登入」加驗證碼。討論後的決定：

- 成員 session 改為 30 天滑動效期，遙控器 14 天滑動效期（原本固定 7 天與 1 年）。`/api/auth/me` 每天最多重簽一次，重簽前向後端確認資格；確認已停用就登出，無法確認則不動。開著的頁面每 6 小時也會再確認一次。
- 遙控器因此可以從試算表停用（原本發出去的登入一年內收不回）。
- 登入頁只顯示六位數字（後端同日支援只傳數字）。
- 移除「兒童」入口（`?kid=1` 與 LINE 的「配對兒童」）：它和遙控器是同一種受限身分的兩條路。受限身分只留遙控器密碼。先前以那條路登入的裝置會被登出一次，改用密碼登入。

需先部署後端。

## 2026-10-11 v1.74.0：排程區顯示自動關機設定的解讀

空調卡的排程區多一行唯讀文字：後端實際讀到的自動關機時數與暫緩時段、試算表填錯時的警告、以及「若現在開機會排在幾點關」。新增 BFF `GET /api/ac/auto-off`（kid 白名單一併加入，裝置頁會讀）。設定仍只在 Sheet 改。
同日後端改為在 Dashboard 的空調指令成功時立即建立／取消自動關機排程，Dashboard 原有的指令後重讀因此不再落空；前端這部分沒有改動。

## 2026-10-10 移除舊的視覺試作

刪除經雲端轉送的視覺控制試作：`/vision` 頁、`/api/vision/v1/*`、`src/lib/vision-*`、`src/components/vision/*`、對應的測試、fixture 腳本與十份文件，以及只給它用的 Playwright 相依。現行的外網編輯是「區域編輯入口」，不受影響。頁面原本就預設關閉，沒有使用者看得到的變化，不調整版本。

## 2026-10-09 部署前先跑檢查與測試

新增 `vercel.json`：建置指令改為 lint → 測試（乾淨環境）→ build，測試失敗就不部署。沒有使用者看得到的變化，不調整版本。

## 2026-10-09 v1.73.3：SoC 溫度線改用全站的溫度色

Mac 溫度圖的 SoC 線由文字色（深灰）改為陶土色 `--color-chart-temperature`，與環境感測的溫度圖一致；圖上只有這一條線，由圖例標示 SoC。

## 2026-10-09 v1.73.2：電腦用量圖的記憶體線改色

RAM／記憶體壓力折線由赭黃（與 CO₂ 圖同色）改為青綠 `--color-chart-memory`，因為與 GPU 的陶土色疊在同一張圖上難以分辨。CPU、GPU 與感測器圖表顏色不變。

## 2026-10-09 v1.73.1：電腦卡移除重複的文字數值

圖表已有的當下數值不再另外寫成文字：移除 Mac 的「SoC 溫度」「記憶體壓力」與 Windows 的「RAM 使用率」文字列。記憶體壓力只在系統等級為警告／嚴重時顯示一行提示。僅前端呈現。

## 2026-10-09 v1.73.0：Mac 卡改顯示單一 SoC 溫度

Mac 的 CPU／GPU 同在一顆晶片上，卡片改成一行「SoC 溫度」（既有的 smc_temperature.tcmb_c）與單一 SoC 溫度線；移除 TCMb／TCMz 數值列與「感測器資訊」。僅前端呈現，agent／後端資料不變。

## 2026-10-09 v1.70.0：Mac 記憶體壓力

## 2026-10-09 v1.71.1：精簡 Mac 電腦卡

依 PC 卡片版型合併 CPU／GPU／記憶體壓力到同一百分比圖，移除獨立壓力面積圖及圖下說明；當下系統壓力狀態保留。TCMb／TCMz 數值併為一行，來源與限制改為可展開資訊。僅前端呈現，agent／後端資料不變。

## 2026-10-09 v1.71.0：連續記憶體壓力曲線

Mac 顯示 pct 連續數值與獨立系統等級；0–100% 面積曲線以系統 level 決定綠／黃／紅，未知等級灰色，缺值／舊 level-only／斷線空白。每分鐘採樣，最多本次後端執行期間 24h。無 RAM 換名、無三級映射或自行訂定顏色百分比門檻；Windows 保留原 RAM。


Mac 電腦卡改顯示系統記憶體壓力正常／警告／嚴重，獨立階梯歷史圖；未知／離線不當正常，缺資料留空。RAM 百分比原契約保留供 Windows／舊 agent，相容部署順序先 home-butler 再 Dashboard。

## 2026-10-06 v1.69.0: owner-only HTTP health (not deployed)

The actual /vision SSR page checks HB owner pin, enabled membership and status grant before rendering. Missing/non-owner access denies. Read-only cards distinguish mini reply from local HTTP health; strict metadata has no image/model/ROI controls. Previous modules remain; historical 9-case demo-page suite is not counted as new page acceptance. 85 unit tests, lint/typecheck/webpack build and13 fake-Sheets TLS/actual Next browser groups passed. Screenshots explicitly label simulated health; no live8768/8771, camera or production host was contacted. Actual owner pin, native HTTP/Keychain and deployment remain unverified.

## 2026-10-06 v1.68.0：視覺狀態沿用家庭登入與 HB 授權（未部署）

status-only pilot 不再要求第二個 vision service token、Dashboard 本地 grants 或 SQLite。沿用既有 LINE/JWT 與 server `HOME_BUTLER_API_KEY`，只轉送驗證後的 user/member role/session expiry；HB Sheets snapshot 是成員與分權唯一 authority。固定 verified HTTPS、default deny/kid deny、7 秒上限、晚到回覆再驗權限，preview/edit/media 仍未啟用。mini 的獨立原生 Keychain device credential 邊界不變，未實際簽名、註冊、讀取或驗收 Keychain。全80 tests、lint/typecheck/webpack build 與10組 fake-Sheets TLS 整合通過，沒有正式 Sheets、相機、憑證或部署操作。

## 2026-10-05 v1.64.0：視覺感測第一階段（本機分支，未部署）

新增手機友善 vision 頁面、可注入 transport、default-deny 伺服器 status／preview／edit 授權，以及隔離合成互動。正式通道與媒體未接通，現役 mini 不變。

## 2026-10-03 v1.62.0：Mac mini 電腦指標顯示（未部署）

電腦卡顯示主機名稱、IP 與 RAM；缺值明確 unavailable，沒有溫度歷史不畫溫度圖。Demo 增加 Mac mini 與 Windows 並列，保持既有 API 與劇院綁定語意。home-butler 新增獨立 macOS collector，正式接入尚未部署。

## 2026-10-03 v1.61.4：首頁排程編輯草稿保留

首頁釘選設備排程每 15 秒背景更新時，載入／失敗提示不再替換整個排程區。
成功讀取後保留元件與新增／編輯草稿，首次讀取仍等待成功才提供表單。
API、後端與設備控制不變。

## 2026-09-28 v1.61.3：排程編輯時間格式

修正 Sheet 讀回未補零的 `7:00` 直接帶入原生時間欄位而顯示空白的問題；
日期／小時先補零，不改時區或實際排程時間。比對時忽略補零差異，API 定位仍傳原始值。
列表 key 改用正規化的排程身分，避免其他列增刪或格式更新時重建編輯表單。
demo 增加未補零的自動排程案例；後端、HA 與 API 契約不變。

# v1.61.1 排程自動同步

## 2026-09-23 v1.61.2：同名待辦完成定位

本 repo 僅更新系統顯示版本；LINE／Siri 的任務 ID 定位與同名澄清修正位於 home-butler。Dashboard 原有 ID API 契約、UI 與 demo 不變；發布時先後端再 Dashboard。本次未部署。

首頁展開設備控制面板與裝置頁停留前景時，每 15 秒自動讀取排程；回到分頁立即更新。首頁面板收合或分頁在背景時不輪詢排程。HB 每 60 秒觀察開機後建立排程，因此仍有後端觀察及下一次讀取的延遲，不需手動重新整理。
沿用共用 query store 與可見性刷新，不新增排程或重送設備指令。

# Dashboard 版本變更紀錄

## 2026-09-20 v1.61.0：待辦提醒區域複選

新增／編輯待辦及建立週期模板可選多個既有照明區域；單區域舊資料保留。
固定 breathe、每區域每分鐘最多一次、完成／停用後停止，提醒頻率與效果不變。
本次不統一 HA 區域、不新增效果編輯器。先後端再前端部署，HA 整合無需重裝。
多區域存於既有「燈光區域ID」JSON 陣列，退版後端需保留解析能力，避免多區域提醒失效。

這裡是**歷史**：每個版本當時的決定與限制，按時間新到舊排列。
目前行為一律以 [AGENTS.md](../AGENTS.md) 的現況章節與程式碼為準；
**不要把這裡的舊版描述改寫成最新版**。若某條舊限制到現在仍然成立，
它應該同時出現在 AGENTS.md 的現況章節。

# v1.57.0 自動關機改用一般排程編輯

使用者要求時數只在 Sheet「自動關機小時數」管理；Dashboard 移除設定面板與 BFF，舊後端 POST 回 410。
HB 每 60 秒觀察 HA，首次 on 依 Sheet 產生來源「自動（HA）」的一筆排程；正整數時數變更用於下輪，0 取消本輪。
Dashboard 原排程區可編輯時間／同一空調參數或刪除，不能編輯未知／失敗結果；刪除後不補回。
以來源與既有 JSON metadata 追蹤本輪；_auto_edited 保留修改，_auto_deleted 的已取消列是隱藏去重紀錄，確認 off 前不能封存。
確認 off 只取消本輪尚未執行的 off；另建的手動排程完全保留。若明確編成 on／調溫則結束 cycle、保留為一般未來排程。
已關閉的成功／取消 cycle 可獨立封存，即使該設備還有未來手動排程。下次 on 才依 Sheet 重新產生。
v1.56 _auto_paused 舊列會恢復為可編輯排程，保留期限；不再因另有手動 off 隱藏或重建此列。
排程增改刪與背景 reconcile／dispatch／archive 共用 cycle lock；寫入前查即時列，歧義拒絕。未知結果不重送。
不新增 Sheet 欄位或 HA 自動化，HA 組件不用更新；不可用家庭家電操作測試。詳見後端 docs/ac-auto-off.md。

# v1.55.0 HA 空調手動排程與控制樣式

Dashboard 空調可新增／修改／取消指定日期時間的一次性排程，由 HB 每 60 秒檢查、經 HA 控制。
新建或明確編輯的 HA 手動排程使用來源「使用者（HA）」；舊列不自動升級，自動／防黴列不能轉換。
執行時重驗來源與目前 provider；切換不一致則取消，不能 fallback 直接 IR。未知結果維持待確認、不重送。
HB 舊自動關機、防黴與回饋仍不對 HA 空調執行；這不是 HA 自動化的編輯器，也不是每日重複排程。
排程共用 Dropdown／38px 控制項與收合卡片；keepMounted 保留草稿，其他延遲載入面板仍按原設定卸載。
html 預留 scrollbar-gutter: stable，舊瀏覽器以 overflow-y: scroll 備援，避免色盤展開引起左右位移。
部署先 HB 再 Dashboard；不需更新 HA 整合或 Sheets 欄位。

# v1.54.0 照明光色控制

照明卡保留電源／亮度，加入白光色溫與可展開的 HSV 二維色盤；特效／場景直接顯示。
通知操作已從日常照明卡移除，既有 ToDo breathe 提醒保留，通知效果編輯器尚未實作。
需要 HA home_butler 1.5.0 才宣告 color_control；舊 HA／PC 不顯示新控制，不可默默忽略色彩請求。
只向允許燈組內支援的燈具送色彩／色溫；HS 經 HA 公開色彩工具套每燈 gamut，色溫使用共同範圍。
調色不附帶開機；白光和彩色不能同時下發，整批預驗證後寫入，未知／部分完成不重送。
色盤放開、滑桿放開／鍵盤完成才送；模式切換只選擇編輯工具，調整後才套用。
目前讀值來自 Bridge；混合光色不平均，mirek 取整後 K 值可能與輸入有小幅差異。
這版聚焦光色卡片；HA 區域統一、HB 除濕機區域對應及 ToDo 效果編輯仍是下一階段，不能宣稱已完成。

# v1.53.0 照明精簡與除濕機保留

使用者決定除濕機完整留在 HB（新家預計中央除濕），不再列 HA 遷移待辦。
HB 夜燈引擎／背景工作／Webhook 及 HA 快照評估已移除；舊 Sheet 保留不執行，規則寫入回 410。
Hub 更新提示與備援轮詢保持；待辦燈光提醒改用 lighting_transport.send_command_sync，不可依賴已刪夜燈模組。
照明卡常駐電源／亮度／場景，效果通知與區域設定收合；除濕機自動／手動設定收合，HB 控制語意不變。
這是既有卡片整理，尚未改成新的全站控制 Layout。部署先後端再 Dashboard，無須重裝 HA 整合。

<!-- BEGIN:nextjs-agent-rules -->

v1.46.0 HA 空調遷移：後端 controlProvider=home_assistant 時，Dashboard 使用整數溫度，隱藏回饋補償；v1.55.0 恢復明確手動排程，舊自動排程仍停用。HA 是狀態來源，失聯顯示未知並停用控制；命令結果未知不可自動重送。其餘設備行為不變。SwitchBot Cloud 仍走雲端，IR 狀態是最後指令而非實體回讀。


v1.45.0 空間感測：`home-assistant-panel.tsx` 只讀 HA 的選定觀測，一般成員可見、
kid 不開放。BFF 驗證 session；資料只在 query store 記憶體保存。
`age_seconds` 加瀏覽器本次讀取後經過時間判斷過期，不比較兩台電腦的絕對時鐘；
失敗、過期、unavailable 均顯示未知，不能把 false／0 與缺值混淆。

v1.51.0：照明 API `agent_id=home_assistant` 顯示 Home Assistant；Hub `light_level` 為 1–20 級，
`source=home_assistant` 的 age_seconds 是 HA 同步年齡，不是設備量測時間。原感測歷史維持五分鐘，
HA 失聯 current 數值 null、history 保留。不得由 demo 通過推定家庭已啟用後端切換旗標。

v1.44.0：空調回饋 interval_min 可設整數 1–30、min_adjust_min 可設整數 1–60；預設仍 5／10 分鐘。後端 valid_config、Dashboard 進階欄位與 simulator 必須一致。回饋啟用且冷暖房開機時，其感測器約每分鐘取值；其他背景讀取及歷史仍每 300 秒。sensor_polling 共用每 ID 的鎖與每個 60 秒時段內的讀取結果，sensor_state.update_current 不寫歷史。1 分鐘查詢不等於設備有新測量，保留樣本去重、冷卻等待、關機／未知結果限制。

# 空調回饋與半度（未遷移設備才適用）

v1.43.0：空調目標步幅 0.5°C，不可用 parseInt 讀取。未啟用回饋時後端四捨五入；命令確認依 POST 的 state.lastTemperature（acAcceptedTemperature）輪詢，不能拿原始半度草稿等待。停用回饋設定後刷新父層裝置並清空草稿。demo 必須保留半度舒適目標與整數 IR 的區別，Apple Home 插件需 1.2.0。

v1.42.1：啟用時按鈕為「保存並立即評估」，無草稿時為「立即評估」；POST 明確傳 `evaluate_now`，無草稿不可傳 config 覆蓋後端。停用僅保存、不評估。顯示後端 `evaluation.status` 的實際結果，不把保存成功說成已發 IR；不可自動重送未知結果。

v1.42.0 空調回饋 UI 位於 `ac-feedback-panel.tsx`，首頁／裝置頁共用。`最後溫度`／`lastTemperature` 仍是舒適目標，IR 下發另讀 `/api/ac/feedback`；不要把补償值寫回面板或 HomeKit 目標。設定 API 必須驗證 Session 並拒絕 kid，後端只接受 owner Key。模擬設定需同步 fixtures、simulator、`tests/demo.test.ts`；保存設定不應觸發 `devices/control`。

## 2026-10-04 SMC temperature integration (unpublished)

Added independent optional TCMb/TCMz fields, strict validation, bounded memory history, UI source labels and null handling. No Sheet-column additions or credential changes. Dashboard version prepared as 1.63.0.


## 2026-10-05 vision loopback HTTP integration

新增server-only固定127.0.0.1 HTTP transport與既有route wiring；production仍拒fixture，
不跟redirect／不重試，strict回應validation。53 unit、lint/typecheck/build、9 UI通過，
三repo實際HTTP/WS/fixture writer串接完成。未部署；media與正式connector仍未啟用。

## 2026-10-06 isolated native media Next runtime validation

Added a bounded real `next start` integration runner for the production build.
Streaming remains confined to explicit test runtime; production runtime keeps
media disabled. The media gate reads runtime NODE_ENV without build-time inlining,
and fixed branded errors preserve safe code/status across separate route bundles.
Process-local lease limits, restart behavior and the unapproved external activation
proposal are documented in `vision-native-preview.md`. No site-wide authentication,
production credentials, camera, HA, provider enrollment or deployment changes.

## 2026-10-06 HB media authority consolidation (v1.66.0, isolated)

Vercel deployment metadata ruled out reliance on a Dashboard singleton. The new
BFF is stateless and delegates leases/revocation to a dedicated HB media channel;
mini initiates the WS and owns local native cleanup. Unknown/restart quarantine
uses monotonic time, await boundaries recheck credentials, and unknown remains
unknown in state responses. Local two-Dashboard/three-service synthetic validation
passed; formal TLS credentials, provider enrollment, relay and deployment remain
unfinished and unauthorized. No short-lived credentials should be minted until
an approved activation window.

## 2026-10-06 reviewable status-only pilot code (v1.67.0)

Added fixed HTTPS/WSS clients and injectable credential providers, HB persistent
digest registry/revocation and explicit main route gates. Pilot masks broader
Dashboard grants and denies config/edit/media; no fallback to old fixture when
pilot credentials are unavailable. Post-await authority checks close expiry/
revocation races. Offline TLS+restart acceptance passed. This completes the code
milestone for status-only pilot review, not activation, media enrollment or a
Keychain adapter. Formal storage/credentials/hosting changes await explicit approval.

## 2026-10-06 credential/storage proposal correction (docs only)

The default mini credential proposal is a dedicated native Keychain broker, not
a plaintext token file. Python file credentials remain fixture-only; native
source/mock validation does not establish signing, installation or real Keychain
acceptance. HB already uses Google Sheets, so a paid Render disk is not assumed
mandatory. The current SQLite adapter is the least code change for strict fresh
revocation checks; a Sheets registry requires additional quota/consistency work.
No storage purchase, deployment, credential or Keychain operation occurred.
Documentation diff checked; no application code/version change in Dashboard.


## 2026-10-06 native package preparation and rollback correction (docs only)

Documented completed native enrollment/manual reconnect/packaging source and its
unsigned inactive package, 200 Floor tests and bounded mock soak. Published Floor
rollback is main 9772b55; unrelated original local 837f544 is a separate live-source
reference, never an overwrite target. Owner identity remains unverified, with the
exact authenticated mapping procedure and actual Sheets read scope documented.
No Dashboard application code or version change (1.69.0); diff check passed.
Signing, Keychain, installation, production network and deployment remain unrun.


## 2026-10-06 approved activation preflight (docs only)

Batch authorization received with a seven-day native enrollment period. Activation
paused for actual Render single-authority/rollout and SPREADSHEET_ID verification;
Render documentation establishes ordinary zero-downtime instance overlap. Public
code-signing identity lookup returned zero valid identities. No secrets, Sheet
writes, signing, install or push performed. User confirmed member uniqueness and
enabled status; no identity inserted into fixtures. Documentation diff checked.


## 2026-10-06 status-only rollout and identity correction (docs only)

Replaced the exclusive-authority setup with per-instance fail-closed status routing;
no disk, household suspension or false single-authority ACK. Media remains off.
Corrected zero-valid-identity inference: original self-signed camera identity exists,
and its installed app passes a pinned public-certificate requirement without trust
changes. Source package codesign inline requirement syntax was corrected separately
in Floor. No private key bytes/secret or identity metadata copied into fixtures.


## 2026-10-09 zone editor entry (v1.72.0)

Added the "編輯區域" link in the space-sensing panel and `/api/zone-editor/enter`,
which signs a 60-second single-use ES256 ticket and redirects the new tab to the
home machine's editor (`ZONE_EDITOR_URL`, `ZONE_EDITOR_SIGNING_KEY`). Removed the
dead 視覺 navigation item; the earlier `/vision` pilot code is untouched and still
flag-gated. Nothing about the user is put in the ticket; images and configuration
never pass through Dashboard.
