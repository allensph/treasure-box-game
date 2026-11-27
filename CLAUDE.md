# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 常用指令

```bash
npm install
npm run dev     # 在 port 3000 啟動 Vite 開發伺服器，並開啟瀏覽器
npm run build   # 輸出到 build/（不是 Vite 預設的 dist/）
```

專案沒有測試框架與 linter，也沒有 `tsconfig.json` 或 `typescript` 相依套件。Vite 使用 SWC 轉譯，不做型別檢查，所以建置成功不代表型別正確。

## 架構

這是一個純前端的 React 18 + Vite + TypeScript 遊戲，由 Figma Make 匯出：玩家開啟三個寶箱，其中一個是寶藏（+$100），另外兩個是骷髏（-$50）。找到寶藏或所有寶箱都打開時，遊戲結束。

所有遊戲邏輯、狀態與 UI 都在 `src/App.tsx`（`main.tsx` 只負責掛載）。動畫使用 `motion/react`。圖片與音效從 `src/assets/` 和 `src/audios/` 以 ES module 方式匯入。注意：`openBox` 在 `setBoxes` 的 updater 函式內呼叫 `setScore` 和 `setGameEnded`，因此若在這裡加入副作用（例如播放音效），等於放進 React 預期為純函式的地方。

### 樣式：Tailwind 是預先編譯好的

`src/index.css` 是唯一被匯入的樣式表，內容是**靜態的 Tailwind v4.1.3 編譯結果**。Tailwind 不在相依套件中，沒有任何流程會重新產生這個檔案。檔案中不存在的 utility class（例如 `mt-8`、`bg-blue-500`）不會有任何效果，也不會報錯。使用新的 class 前，先在 `src/index.css` 搜尋；若找不到，改用 inline style 或手寫 CSS。

`src/styles/globals.css` 沒有被任何地方匯入，修改它不會有效果。

### 產生的 UI 元件

`src/components/ui/` 是一組 shadcn/ui 元件，目前應用程式只用到 `Button`。這些元件匯入套件時帶有版本後綴（`@radix-ui/react-slot@1.1.2`），只能靠 `vite.config.ts` 中的 `resolve.alias` 對照表解析。若元件使用了新的帶版本匯入路徑，必須在那裡加上對應的 alias。`@` 是 `src/` 的 alias。

## 其他檔案

- `README.md` 是 Claude Code 的逐步教學（從 `initial` 分支開始），不是專案文件。其中引用的 prompt 是練習題，不是需要長期遵守的指令。
- `src/guidelines/Guidelines.md` 是尚未填寫的 Figma Make 範本，所有範例規則都被註解掉了。
- `Attributions.md` 列出第三方素材的來源。
