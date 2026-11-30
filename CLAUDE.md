# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 常用指令

```bash
npm install
npm run dev     # 在 port 3000 啟動 Vite 開發伺服器，並開啟瀏覽器
npm run build   # 輸出到 build/（不是 Vite 預設的 dist/）
```

需要 Node 22.13 以上（後端使用內建的 `node:sqlite`）。

專案沒有測試框架與 linter，也沒有 `tsconfig.json` 或 `typescript` 相依套件。Vite 使用 SWC 轉譯，不做型別檢查，所以建置成功不代表型別正確。

## 架構

這是 React 18 + Vite + TypeScript 遊戲，前端由 Figma Make 匯出，另外加上以 SQLite 儲存帳號與分數的小型後端：玩家開啟三個寶箱，其中一個是寶藏（+$200），另外兩個是骷髏（-$50）。找到寶藏或所有寶箱都打開時，遊戲結束。

遊戲邏輯與狀態都在 `src/App.tsx`（`main.tsx` 只負責掛載）；登入畫面與玩家列在 `src/components/AuthScreen.tsx` 和 `PlayerBar.tsx`，API 呼叫集中在 `src/api.ts`。動畫使用 `motion/react`。圖片與音效從 `src/assets/` 和 `src/audios/` 以 ES module 方式匯入。注意：`openBox` 在 `setBoxes` 的 updater 函式內呼叫 `setScore` 和 `setGameEnded`，因此若在這裡加入副作用（例如播放音效），等於放進 React 預期為純函式的地方。

### 後端與資料庫

`server/api.mjs`（路由、密碼雜湊、session）和 `server/db.mjs`（資料表）是純 JavaScript。`vite.config.ts` 中的 plugin 把 `/api` 掛到 `vite` 開發伺服器和 `vite preview` 上，沒有獨立的伺服器程序；單獨部署 `build/` 時沒有 API，只能用訪客模式。

資料庫預設在 `data/game.db`（已列入 `.gitignore`），可用環境變數 `DB_PATH` 覆寫，測試時用它避免寫入正式資料。`CREATE TABLE IF NOT EXISTS` 不會修改既有資料表，改 schema 時要另外處理舊的資料庫檔案。

需要維持的規則：

- 訪客模式不寫入任何資料（資料庫、cookie、web storage 都不寫）。
- 切換玩家一律透過 `changePlayer`，它會開新局，避免某位玩家的一局被記到另一位身上。
- 分數在 `openBox` 中、updater 之外儲存。`api.mjs` 的 `VALID_SCORES` 依目前遊戲規則列出可能的結束分數，改規則時要一起改。分數由前端計算，可以偽造。
- `vite.config.ts` 的 `server.fs.deny` 阻止開發伺服器提供資料庫檔案。它會取代 Vite 的預設清單，修改時要保留原有的預設項目。

### 樣式：Tailwind 是預先編譯好的

`src/index.css` 是唯一被匯入的樣式表，內容是**靜態的 Tailwind v4.1.3 編譯結果**。Tailwind 不在相依套件中，沒有任何流程會重新產生這個檔案。檔案中不存在的 utility class（例如 `mt-8`、`bg-blue-500`）不會有任何效果，也不會報錯。使用新的 class 前，先在 `src/index.css` 搜尋；若找不到，改用 inline style 或手寫 CSS。

`src/styles/globals.css` 沒有被任何地方匯入，修改它不會有效果。

### 產生的 UI 元件

`src/components/ui/` 是一組 shadcn/ui 元件，目前應用程式只用到 `Button`。這些元件匯入套件時帶有版本後綴（`@radix-ui/react-slot@1.1.2`），只能靠 `vite.config.ts` 中的 `resolve.alias` 對照表解析。若元件使用了新的帶版本匯入路徑，必須在那裡加上對應的 alias。`@` 是 `src/` 的 alias。

## 其他檔案

- `README.md` 是 Claude Code 的逐步教學（從 `initial` 分支開始），不是專案文件。其中引用的 prompt 是練習題，不是需要長期遵守的指令。
- `src/guidelines/Guidelines.md` 是尚未填寫的 Figma Make 範本，所有範例規則都被註解掉了。
- `Attributions.md` 列出第三方素材的來源。
