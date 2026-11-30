---
description: 檢查前置需求、引導 GitHub 登入、建立 repo，並把尋寶遊戲部署到 GitHub Pages
---

把目前的專案部署到使用者的 GitHub：原始碼放在 `https://github.com/{USERNAME}/{REPO}`，遊戲網站放在 `https://{USERNAME}.github.io/{REPO}/`。`{USERNAME}` 是登入的 GitHub 帳號，`{REPO}` 是使用者自訂的專案名稱。

全程使用繁體中文。依序執行下列步驟，每一步通過才進入下一步。指令中的 `{USERNAME}`、`{REPO}` 和其他大括號佔位符要換成實際值。不同次的 shell 呼叫不會保留變數，需要沿用的路徑請記下實際值。

## 全程規則

- 不使用 force push（包括 `--force`、`--force-with-lease`、`+refspec`），不刪除 repo 或遠端分支。
- 不修改 `origin`，不改變目前分支追蹤的遠端（`git push` 不加 `-u`）。
- 不要求、不代填、不顯示密碼、驗證碼或 token。登入和授權一律由使用者操作。
- 安裝工具、commit、`git init`、修改 Git 設定或遠端、建立 repo、推送、更改 Pages 設定，都要先取得使用者同意。步驟 9 的同意涵蓋步驟 10、11 中列出的操作。
- 任何步驟失敗就停止，回報原始錯誤訊息，並說明哪些操作已經完成。
- **推送、clone 和查詢遠端時，一律透過 `gh` 取得憑證**，讓 Git 和 `gh` 使用同一個帳號。照下方指令保留兩個 `-c` 參數：第一個清除原有的 credential helper，第二個指定 `gh`。它們只對該次指令有效，不修改任何 Git 設定。
- **固定部署帳號：** 步驟 3 確認的 `{USERNAME}` 在整個流程中不能改變。建立 repo、推送和更改 Pages 設定的指令前面都有帳號核對，必須和該指令在**同一次 shell 呼叫**中執行，不能省略。核對失敗時停止，說明目前帳號和同意部署的帳號不同；不要自行執行 `gh auth switch`。使用者要改用別的帳號時，從步驟 3 重新開始。

## 步驟 1：說明

先告訴使用者：

- 新建的 repo 是**公開**的，任何人都能看到原始碼和 commit 歷史。
- 本指令檔 `deploy_github_page.md` 會一起放到網站（`gh-pages` 分支），**任何人都能下載**。它不會因此加入 `main`。
- GitHub Pages 只能放靜態檔案，沒有本專案的 `/api`，所以**網站只能用訪客模式**。註冊、登入和分數紀錄無法使用。

## 步驟 2：檢查工具

```bash
git --version
gh --version
node --version   # 需要 22.13 以上
npm --version
```

缺少工具或版本太舊時，說明安裝方式（macOS 可用 `brew install git gh node`），先詢問使用者是否安裝。沒有 Homebrew 時，提供官方下載頁面讓使用者自行安裝。

## 步驟 3：引導 GitHub 登入

本指令使用 GitHub CLI（`gh`）的登入。`gh` 的登入和瀏覽器分開：token 存在這台電腦上，**在 GitHub 網頁登出不會讓 `gh` 登出**。

### 權限範圍說明

在請使用者登入、授權或確認帳號**之前**，先告知：

- 本指令需要 `repo` 權限。它涵蓋這個帳號可存取的**所有 repo（包括私人 repo）的讀寫**，不只這次要建立的那一個。
- `gh auth login` 通常還會一併要求 `read:org`、`gist` 等權限，以授權畫面和 `gh auth status` 顯示的為準。
- 指令結束後登入仍會保留。要移除本機登入用 `gh auth logout --hostname github.com`；要撤銷授權，到 GitHub 的 Settings → Applications → Authorized OAuth Apps 撤銷 GitHub CLI。
- `gh` 預設把 token 存在系統的憑證儲存區；找不到可用的儲存區時，可能存成明文檔案。`gh auth status` 的帳號後方會標示來源（例如 `keyring` 或檔案路徑），是檔案路徑時要提醒使用者。
- 不能接受這個權限範圍時，停止指令。限定範圍的 token 需要使用者自行建立和設定，本指令沒有支援或測試過，**不要請使用者把 token 貼到對話中**。

### 檢查登入狀態

```bash
gh auth status --hostname github.com
```

依結果處理：

- **還沒有 GitHub 帳號：** 請使用者到 https://github.com/signup 自行註冊並完成信箱驗證，再繼續登入。
- **尚未登入或登入失效：** 依下方的「登入引導」。
- **權限不足**（權限清單中沒有 `repo`，或後續操作回報缺少權限）：說明缺少的權限，請使用者在終端機執行 `gh auth refresh -h github.com -s repo` 並在瀏覽器授權。
- **已登入：** 先明確告訴使用者「**偵測到這台電腦先前的 `gh` 登入，這次會直接沿用，所以不會跳出登入畫面；即使你已在 GitHub 網頁登出也一樣**」。接著顯示帳號、權限清單和憑證儲存位置，詢問是否用這個帳號部署。要換帳號時，已登入過的帳號用 `gh auth switch`，其他帳號依登入引導。

如果 `gh auth status` 因網路問題失敗，回報網路錯誤並停止，不要當成未登入。環境變數 `GH_TOKEN` 或 `GITHUB_TOKEN` 有設定時會蓋過登入的帳號，這種情況要告訴使用者（不要印出內容）。

### 登入引導

1. 請使用者開一個**一般終端機視窗**（登入需要互動操作），執行：
   ```bash
   gh auth login --hostname github.com --git-protocol https --web
   ```
2. 說明畫面上的步驟：複製一次性驗證碼，在瀏覽器中輸入並授權。如果詢問是否用 GitHub 憑證進行 Git 操作，選 **Yes**。提醒使用者不要把驗證碼貼到對話中。
3. 請使用者完成後回覆「登入完成」，然後**停下來等待**。
4. 重新執行 `gh auth status`。確認成功才繼續；仍然失敗時依錯誤訊息協助排除。

登入確認後，取得帳號名稱，作為 `{USERNAME}`：

```bash
gh api user --jq .login
```

再檢查 `git config user.name` 和 `git config user.email`。任一項沒有設定時，詢問使用者要用的值，同意後只設定在本專案（不加 `--global`）。可以告訴使用者，GitHub 的 Email 設定頁有提供 noreply 信箱。

## 步驟 4：詢問 REPO 名稱

**每次執行都詢問**使用者要用的 `{REPO}`，不要自行決定或沿用上次的名稱。

- 只接受英數、`.`、`_`、`-`，長度 1–100，不能是 `.` 或 `..`，不能以 `.git` 結尾。不符合時說明原因並重新詢問。通過檢查後才能把名稱放進任何指令。
- 不接受 `{USERNAME}.github.io`（使用者網站的網址路徑不同，本指令不支援）。
- 不接受 `claude_code_treasure_game`（現有的課程 repo，已有自己的 `main` 和 `gh-pages` 分支）。
- 名稱比對不分大小寫。

## 步驟 5：檢查工作區

先確認本機是不是 Git 專案：

```bash
git rev-parse --is-inside-work-tree
```

**不是 Git 專案時：** 說明需要 `git init` 並建立第一個 commit，同意後才執行。commit 前確認 `.gitignore` 有排除 `node_modules/`、`build/`、`data/`、`.env*` 和 `.claude/commands/deploy_github_page.md`，列出要加入的檔案，並先做步驟 6 的檔名與內容檢查。

**是 Git 專案時：** 確認目前在某個分支上（`git branch --show-current` 有輸出），再執行 `git status --short --untracked-files=all`。

- 沒有未 commit 的修改：繼續。
- 有修改：列出清單，讓使用者選擇**先 commit** 或**停止**。
  - 選 commit：先檢查這些檔案沒有機密內容，提出 commit 訊息，同意後只加入列出的檔案並 commit。
  - 選停止：結束指令。

## 步驟 6：公開前檢查

檢查即將推送的目前分支，包含整個 commit 歷史。下列指令只列出檔名和 commit 編號，**不要印出疑似機密的內容**。

```bash
# 疑似機密的檔名（.env.example 除外）
git log --format= --name-only HEAD | sort -u \
  | grep -Ei '(^|/)\.env($|\.)|\.(db|sqlite|sqlite3|pem|key|p12|pfx)(-journal|-wal|-shm)?$|(^|/)id_(rsa|ed25519)$' \
  | grep -vE '(^|/)\.env\.example$'

# 疑似金鑰的內容
git log HEAD --format='commit %h' --name-only \
  -G'ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|sk-[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY'
```

兩個指令都沒有輸出才算通過（`grep` 沒有符合時的結束代碼 1 是正常的）。有輸出時列出檔名與 commit，停止部署。告訴使用者：只刪掉目前的檔案並不能移除歷史紀錄，已外洩的金鑰需要作廢重發。使用者確認是誤判後才能繼續。這項檢查只能抓到常見格式，不能保證沒有機密。

## 步驟 7：檢查 Repo 是否存在

先確認 Git 沒有把 HTTPS 網址改寫成其他位址（例如透過 `url.<base>.insteadOf` 改成 SSH）。改寫後不會使用 `gh` 的憑證，帳號也就無法保證一致。

```bash
git ls-remote --get-url https://github.com/{USERNAME}/{REPO}.git
```

輸出必須和輸入的網址完全相同。不同時停止，告訴使用者是哪個設定造成的（`git config --show-origin --get-regexp '^url\.'`），由使用者決定是否調整，不要代為修改。輸出中若含憑證要遮蔽。

```bash
gh api repos/{USERNAME}/{REPO} --jq '{full_name, private, default_branch}'
```

- **回應 `HTTP 404`：** repo 不存在。記為「將建立新的公開 repo」，在步驟 10 建立。
- **其他錯誤**（網路、401、403、rate limit 等）：停止。**不能當成 repo 不存在。**
- **repo 已存在：** 回傳的 `full_name` 擁有者必須是 `{USERNAME}`（改名過的 repo 會轉址到別的名稱，這種情況停止）。再判斷內容：
  ```bash
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' ls-remote --heads https://github.com/{USERNAME}/{REPO}.git
  ```
  - 沒有任何分支（空的 repo）：可以接續部署。
  - 有 `main`，且它的 commit 是本機 `HEAD` 的祖先（`git merge-base --is-ancestor {REMOTE_SHA} HEAD` 成功）：這是同一個專案，可以更新。
  - 其他情況：停止，說明原因，請使用者換名稱或自行處理。
  - 可以接續或更新時，仍要詢問使用者同意使用這個既有 repo。如果它是私人的，不要更改可見性；告訴使用者免費方案的私人 repo 無法使用 Pages，且付費方案的 Pages 網站通常仍是公開的，由使用者決定繼續或停止。

## 步驟 8：本機建置

在建立 repo 之前先確認能建置。沒有 `node_modules/` 時，先詢問是否執行 `npm install`；安裝後如果有檔案被修改，回到步驟 5。

```bash
OUT="$(mktemp -d)/site"
npx vite build --base=/{REPO}/ --outDir "$OUT" --emptyOutDir && echo "OUT=$OUT"
grep -o '/{REPO}/assets/[^"]*' "$OUT/index.html"
```

記下 `OUT` 的實際路徑。建置失敗，或 `index.html` 沒有指向 `/{REPO}/assets/` 時停止。子路徑只透過 `--base` 指定，**不要修改 `vite.config.ts`**，以免影響本機開發和其他部署方式。

## 步驟 9：部署前確認

檢查現有遠端（`git remote -v`，輸出中若含憑證要遮蔽），然後列出：

- 帳號 `{USERNAME}`、repo `{REPO}`，以及這次是**建立新的公開 repo** 還是**更新既有 repo**（註明可見性）
- 要推送的分支與最新 commit：目前分支推成新 repo 的 `main`。只推送這個分支
- commit 歷史中的作者信箱會公開（用 `git log HEAD --format=%ae | sort -u` 列出給使用者看）
- 之後的建立與推送都用帳號 `{USERNAME}` 的 `gh` 憑證；中途切換帳號會停止
- 遠端名稱 `pages`。如果 `pages` 已經指向別的網址，列出舊網址和新網址，詢問是否改指向新網址
- 網站內容會推到 `gh-pages` 分支，並啟用或確認 GitHub Pages
- 指令檔會公開在 `https://{USERNAME}.github.io/{REPO}/deploy_github_page.md`，也能在 `gh-pages` 分支看到
- 原始碼網址 `https://github.com/{USERNAME}/{REPO}` 與網站網址 `https://{USERNAME}.github.io/{REPO}/`

**取得使用者明確同意後才繼續。** 沒有同意就停止。

## 步驟 10：建立 Repo 並推送原始碼

1. 只有步驟 7 判定不存在時才建立（不要加 `--source`、`--remote` 或 `--push`，避免動到現有遠端）：
   ```bash
   test "$(gh api user --jq .login)" = "{USERNAME}" && gh repo create {USERNAME}/{REPO} --public
   ```
2. 設定 `pages` 遠端。不存在時用 `git remote add pages https://github.com/{USERNAME}/{REPO}.git`；使用者同意改指向時用 `git remote set-url pages https://github.com/{USERNAME}/{REPO}.git`。接著檢查 `git remote get-url --push --all pages`，輸出必須只有 `https://github.com/{USERNAME}/{REPO}.git` 這一行；不是的話（例如設了 `pushurl` 或 `pushInsteadOf`）停止並說明。
3. 推送原始碼。空的 repo 必須先推 `main`，讓它成為預設分支：
   ```bash
   test "$(gh api user --jq .login)" = "{USERNAME}" && git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push pages HEAD:main
   ```

推送因憑證或權限失敗時，回報錯誤並檢查 `gh auth status`（回到步驟 3），不要改用其他憑證，也不要修改 Git 設定。推送因遠端有新的 commit 被拒絕時，停止，不要強制推送。中途失敗時保留已建立的 repo，下次執行會在步驟 7 檢查它的狀態。

## 步驟 11：部署網站並啟用 Pages

在專案資料夾外的暫存資料夾處理 `gh-pages`。先記下專案資料夾的絕對路徑 `{PROJECT}`，並用 `mktemp -d` 建立 `{WORK}`。

先確認遠端是否已有 `gh-pages`（`git -c credential.helper= -c 'credential.helper=!gh auth git-credential' ls-remote --heads https://github.com/{USERNAME}/{REPO}.git gh-pages`；指令失敗要停止，不能當成沒有）。

- 已有：`git -c credential.helper= -c 'credential.helper=!gh auth git-credential' clone --depth 1 --branch gh-pages --single-branch https://github.com/{USERNAME}/{REPO}.git "{WORK}/pages"`
- 沒有：`git init -b gh-pages "{WORK}/pages"`，再執行 `git -C "{WORK}/pages" remote add origin https://github.com/{USERNAME}/{REPO}.git`

指令檔沒有被 Git 追蹤，步驟 6 掃不到它，複製前要另外檢查。指令檔位於 `{PROJECT}/.claude/commands/deploy_github_page.md`，找不到時停止。

```bash
grep -cE 'ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|sk-[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}' "{PROJECT}/.claude/commands/deploy_github_page.md"
```

結果必須是 `0`（此時 `grep` 的結束代碼 1 是正常的）。不是 `0` 時停止，請使用者檢查檔案中的金鑰或信箱，**不要印出符合的內容**。

用建置結果取代暫存資料夾的內容，再把指令檔複製到網站根目錄。下列指令只能在 `{WORK}/pages` 上執行，clone 或 init 沒有成功就不要執行：

```bash
git -C "{WORK}/pages" rm -rq --ignore-unmatch .
cp -R "{OUT}/." "{WORK}/pages/"
touch "{WORK}/pages/.nojekyll"
cp "{PROJECT}/.claude/commands/deploy_github_page.md" "{WORK}/pages/deploy_github_page.md"
git -C "{WORK}/pages" add -A
git -C "{WORK}/pages" status --short
```

有變更時，用專案的作者設定 commit 後推送；沒有變更就略過。

```bash
git -C "{WORK}/pages" -c user.name="$(git -C "{PROJECT}" config user.name)" -c user.email="$(git -C "{PROJECT}" config user.email)" commit -qm "部署網站"
test "$(gh api user --jq .login)" = "{USERNAME}" && git -c credential.helper= -c 'credential.helper=!gh auth git-credential' -C "{WORK}/pages" push origin HEAD:gh-pages
```

記下 `git -C "{WORK}/pages" rev-parse HEAD` 的值 `{PAGES_SHA}`。接著檢查 Pages 設定：

```bash
gh api repos/{USERNAME}/{REPO}/pages --jq '{status, build_type, source, html_url}'
```

- 回應 `HTTP 404`：啟用 Pages。
  ```bash
  test "$(gh api user --jq .login)" = "{USERNAME}" && gh api -X POST repos/{USERNAME}/{REPO}/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'
  ```
  回應 409 表示已經啟用，重新查詢設定。
- 已啟用且來源是 `gh-pages` 的 `/`（`build_type` 為 `legacy`）：不用修改。
- 已啟用但來源不同：顯示目前設定，詢問是否改成 `gh-pages`。同意後才執行：
  ```bash
  test "$(gh api user --jq .login)" = "{USERNAME}" && gh api -X PUT repos/{USERNAME}/{REPO}/pages -f build_type=legacy -f 'source[branch]=gh-pages' -f 'source[path]=/'
  ```
- 其他錯誤：停止並回報。

## 步驟 12：驗證與回報

1. 查詢建置狀態，直到 `status` 是 `built` 且 `commit` 等於 `{PAGES_SHA}`，最多等約 5 分鐘。需要間隔等待時，用背景執行的迴圈。
   ```bash
   gh api repos/{USERNAME}/{REPO}/pages/builds/latest --jq '{status, commit, error: .error.message}'
   ```
   `errored` 時回報錯誤訊息。超過時間仍未完成時，照實說明尚未確認，附上 `https://github.com/{USERNAME}/{REPO}/actions` 讓使用者查看。
2. 確認網站首頁回應 200，再確認首頁引用的主要 JavaScript 和 CSS 檔也回應 200，且 JavaScript 檔名和 `{OUT}` 中的一致（不一致代表看到的還是舊版）。剛部署完可能短暫回應 404，可稍後重試。
3. 確認指令檔可以下載，且內容和本機相同（沒有輸出差異、結束代碼為 0）：
   ```bash
   curl -fsS https://{USERNAME}.github.io/{REPO}/deploy_github_page.md | cmp - "{PROJECT}/.claude/commands/deploy_github_page.md"
   ```
4. 確認原始碼已推上去：`git -c credential.helper= -c 'credential.helper=!gh auth git-credential' ls-remote pages refs/heads/main` 的結果等於本機 `HEAD`。

最後回報：

- 原始碼：`https://github.com/{USERNAME}/{REPO}`（clone 網址 `https://github.com/{USERNAME}/{REPO}.git`）
- 遊戲網站：`https://{USERNAME}.github.io/{REPO}/`（只能玩訪客模式）
- 指令檔：`https://{USERNAME}.github.io/{REPO}/deploy_github_page.md`
- 建立或更新了哪些東西，以及哪些項目沒有驗證
- 之後要更新網站，重新執行 `/deploy_github_page` 並輸入同一個 `{REPO}`
