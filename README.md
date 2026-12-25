# Smart Home Dashboard

[HomeButler](https://github.com/CZLin-TW/home-butler) 的家庭操作介面，提供家電、照明、環境、待辦與庫存管理。
Dashboard 負責畫面、配對登入、Session 與 API 代理；設備控制來源及業務規則由後端與 HA 決定。
使用 Next.js、TypeScript 與 Tailwind CSS，由使用者規劃需求、透過 AI 協作開發。

## 開始使用與版本選擇

- **先看介面：** `npm ci` 後執行 `npm run demo`，開啟 `http://127.0.0.1:3001`。
  使用合成家庭資料、不需 LINE 配對或真實家電；請在無正式憑證的獨立 checkout 使用。
  [Demo 與新 Session 接手](docs/demo-mode.md)
- **正式使用：** 先部署 HomeButler，再依本頁「環境變數」「建置與部署」連接自己的後端。
- **家電來源：** 空調、電扇、感測器與燈都由後端經 Home Assistant 取得，Dashboard 不直接連 HA 或持有 HA 金鑰。
  [HA 安裝與切換](https://github.com/CZLin-TW/home-butler/blob/main/homeassistant/README.md)
- **要完整 HA 前架構：** 最後快照為 **v1.44.0**，Dashboard `2c31431d0588e4cfbe8323384234f64d092dfd9d` 搭配
  HomeButler `5c0b681f149741236d16d100bf96b734d1b1f767`。請成套固定，不要只退前端。
  [下載此 Dashboard ZIP](https://github.com/CZLin-TW/Dashboard/archive/2c31431d0588e4cfbe8323384234f64d092dfd9d.zip) ·
  [兩個 repo 的版本索引與 Git 指令](https://github.com/CZLin-TW/home-butler/blob/main/docs/version-selection.md)

系統顯示版本來自本 repo `package.json`；專案沒有同名 Git tag／Release，下載舊版使用 commit SHA。
新開發者先讀 [AGENTS.md](AGENTS.md)、[驗證紀錄](docs/verification.md) 與
[多 repo 系統導覽](https://github.com/CZLin-TW/home-butler/blob/main/docs/system-overview.md)。

## 系統架構

```text
瀏覽器 → Dashboard（登入、簽章、轉送）→ HomeButler → Home Assistant → 家電、燈、感測器
瀏覽器 → 家中主機的影像閘道（監視器畫面，不經過 Dashboard）
LINE → HomeButler（同一份資料的對話介面）
```

- HomeButler 保管家庭資料（待辦、庫存、排程、成員）並決定誰能做什麼；HA 是設備的唯一來源，除濕機由 HomeButler 直接連。
- HA 失聯時狀態顯示未知、停用控制，不會改走別的路徑，也不會自動重送結果未知的指令。
- 部署先後端、再前端；回復順序相反。詳細架構見 [後端 README](https://github.com/CZLin-TW/home-butler)。

## 技術棧

| 技術 | 用途 |
|------|------|
| [Next.js](https://nextjs.org/) 16 | 全端框架（App Router） |
| [React](https://react.dev/) 19 | UI 渲染 |
| [TypeScript](https://www.typescriptlang.org/) 5 | 型別安全 |
| [Tailwind CSS](https://tailwindcss.com/) 4 | 樣式（色彩在 `globals.css` 的 `@theme`） |
| [Motion](https://motion.dev/) | 方塊放大成面板、設定頁與導覽列的動畫 |
| [Lucide React](https://lucide.dev/) | 圖示（全站統一） |
| [Recharts](https://recharts.org/) | 環境、除濕機與電腦的 24 小時曲線 |
| [jose](https://github.com/panva/jose) | 登入 session、對後端的身分簽章、監視器通行票 |

## 畫面

樣子參考 Apple 家庭與 Apple 提醒事項。只有兩頁，打開就是裝置頁。

### 裝置 `/devices`

由上到下：監視器、不分房間的燈、各個房間、自動化、電腦。沒有內容的段落不顯示。

- **房間**：標題右邊是溫度、濕度、CO₂ 與有沒有人（沒有感測器的不顯示），各自點開看 24 小時；下面是這個房間的冷氣、電風扇、除濕機與燈。房間就是 Home Assistant 的區域。有沒有人只有 LINE 登入的家人看得到。順序全家共用，從帳號選單的「房間順序」調整。
- **方塊與面板**：方塊寫名稱與狀態，開著的是白底。點方塊會從原地放大成控制面板，點空白處關閉。
- **齒輪**：面板右下的齒輪是細部設定：排程的新增與修改、自動關機、除濕規則、燈的名稱。
- **冷氣**：模式、整數溫度 16–30°C、風速改好後按「送出設定」才送出。
- **燈**：亮度、白光色溫、彩色、場景與效果，依那個區域的能力出現。
- **監視器**：每台一張小圖，點開是連續的大圖。只有 LINE 登入的家人看得到，遙控器沒有。
- **自動化**：Home Assistant 最近自己做了什麼，劇院連動的開關，以及電子相框每天幾點更新天氣預報。
- **電腦**：處理器、顯示卡、溫度與記憶體的曲線，以及家中主機背景服務的狀態。

### 清單 `/lists`

最上面兩個大方塊切換「待辦」與「庫存」（`?tab=food` 直接打開庫存）。

- **新增**：直接在清單上打字，按 Enter 就存好並接著下一筆。
- **待辦**：點圓圈完成，點文字打開詳細頁，可設日期、起迄時間、負責人、公開或私人、重複規則與燈光提醒。
  最近七天完成的可以放回。從 Google 日曆或 Notion 來的會標示來源，Notion 的只能完成。
- **庫存**：點圓圈表示用完，七天內可以放回；「刪除」留給輸入錯誤。依到期日排列並提醒。

### 戶別

家裡有兩戶以上時，右上角帳號旁會出現戶名，點它切換。裝置與庫存跟著選的那一戶，待辦跟著人。
遙控器只顯示戶名，不能切換。

### 登入 `/login`

- **家人**：頁面顯示六位數字，在 LINE 傳給家庭管家就登入，全程不離開這個頁面（加到主畫面的 PWA 也可以用）。數字 5 分鐘有效。
- **遙控器模式**：用密碼登入，只能用裝置頁。

## 程式結構

```text
src/app/                 頁面與伺服器路由
  devices/ lists/ login/
  api/hb/[...path]       轉給 HomeButler /v2/…，允許清單在 lib/hb-rules.ts
  api/household          記住這個裝置看哪一戶
  api/cameras/ticket     看監視器的通行票
  api/zone-editor/enter  進入區域編輯工具的通行票
  api/auth/…             登入、登出、延長
  api/version            公開的版本號
src/components/
  ui/                    方塊、面板、設定頁、收合、讀取狀態
  layout/                頁框與導覽列
  devices/               各種設備的面板、排程、監視器、圖表
  lists/                 待辦與庫存
src/hooks/               資料讀取與快取、自動更新、燈、劇院、監視器、疊層
src/lib/                 型別、規則、簽章、快取；demo/ 是模擬家庭
src/proxy.ts             未登入與遙控器的閘門
tests/                   離線測試
```

- 瀏覽器只呼叫 `/api/hb/<路徑>`。沒列在允許清單的一律拒絕，成員與遙控器分開列。
- 裝置頁每 7 秒重讀一次，圖表歷史每 5 分鐘；清單與燈用版本號檢查，別處改了約 15 秒內出現。
- 上次的資料存在這台裝置上，打開先顯示再更新；登出就清掉，誰在哪個房間永遠不存。
- 各部分的設計理由與約束寫在 [AGENTS.md](AGENTS.md)。

## 環境變數

| 變數名稱 | 說明 | 必要 |
|----------|------|------|
| HOME_BUTLER_URL | HomeButler 的網址（預設 `https://home-butler.onrender.com`） | 必要 |
| HOME_BUTLER_DASHBOARD_KEY | Dashboard 自己的金鑰，與 HomeButler 設定的相同 | 必要 |
| DASHBOARD_ASSERTION_KEY | 簽「代表誰在操作」用，至少 32 字，與 HomeButler 設定的相同 | 必要 |
| SESSION_JWT_SECRET | 簽登入 session 用，建議 `openssl rand -hex 32`。沒設時改用 `LINE_LOGIN_CHANNEL_SECRET`；正式環境兩者都沒有就無法登入 | 必要 |
| LINE_LOGIN_CHANNEL_SECRET | 只在沒設 `SESSION_JWT_SECRET` 時當作替代 | 選用 |
| ZONE_EDITOR_URL | 家中主機影像閘道的對外網址，只能是純 https origin（不含路徑與連接埠），同時是通行票的 audience | 選用（與下一項成對） |
| ZONE_EDITOR_SIGNING_KEY | 簽通行票的 ES256 私鑰（PKCS8 PEM），公鑰放在家中主機。任一項缺少或格式不對，監視器與區域編輯都不出現 | 選用（與上一項成對） |

## 建置與部署

```bash
npm ci
npm run dev      # http://localhost:3000，需要上面的環境變數
npm run demo     # http://127.0.0.1:3001，模擬家庭，不需任何憑證
npm run test:demo
npm run lint
npm run build && npm run start
```

標準的 Next.js 應用，可部署到任何支援 Node.js 的平台。目前部署在 Vercel：推 `main` 就部署，
`vercel.json` 讓建置先跑 lint 與測試，失敗就保留上一版。

## 登入效期

兩種身分都是「有在用就延長」。載入頁面時、以及開著的頁面每 6 小時會確認一次；session 簽發超過一天時，先向 HomeButler 確認資格再重簽，所以常用的裝置不必重登。

- 家人：30 天。在「家庭成員」分頁改成停用後，最慢一天內被登出。
- 遙控器：14 天。取消那一台的啟用後，最慢一天內被登出；只改密碼不會登出已登入的裝置。
- 後端連不上時不延長也不登出，下次再試。
- 要一次登出所有人，就更換 `SESSION_JWT_SECRET`。

## 色彩

「暖石白 × 深海藍」日間主題，集中在 `globals.css` 的 `@theme`；方塊與面板的圖示色在 `components/ui/tile.tsx` 的 `C`。

| Token | Hex | 語義 |
|---|---|---|
| `cool` | `#315B70` | 主要操作、選取、連結、焦點 |
| `fresh` | `#47745D` | 運轉、成功 |
| `warm` | `#AC4943` | 失敗、刪除、已過期 |
| `amber` | `#855E18` | 等待、即期提醒 |
| `chart-temperature`／`chart-humidity`／`chart-co2` | `#A75F40`／`#315B70`／`#855E18` | 圖表序列 |

依語意使用，不以設備種類分配警示色；狀態一定同時有文字或圖示，不只靠顏色。

## 版本

`package.json` 的版本是整個系統對使用者的版本。HomeButler 從 `/api/version` 讀它，不需要兩邊同步修改。

## 延伸閱讀

- [AGENTS.md](AGENTS.md)：現況與約束，改程式前先讀
- [測試模式](docs/demo-mode.md)、[驗證紀錄](docs/verification.md)、[版本變更紀錄](docs/agents-history.md)
- [系統導覽](https://github.com/CZLin-TW/home-butler/blob/main/docs/system-overview.md)：各個 repo 的責任與部署順序
