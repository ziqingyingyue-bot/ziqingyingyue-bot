# 專案自動同步

`sync-projects.mjs` 會讀取 `ziqingyingyue-bot` 帳號下所有公開、非 Fork 的倉庫，自動維護 Profile README 的專案區塊。

## 自動更新的內容

- 新公開的倉庫會依建立時間排序，接在人工精修的專案後方，自動生成深海底色 SVG 卡片，存放於 `assets/auto/`。
- 所有卡片編號由腳本重新計算：`PROJECT 01`、`PROJECT 02`、`PROJECT 03`……；開頭「從深海出發的 N 個作品」也會同步改成對應的中文量詞。
- 卡片欄位取自倉庫真實資料：
  - 名稱／定位：倉庫描述；若描述以「名稱 — 說明」開頭，取名稱作標題，否則使用倉庫名。
  - 技術棧：主要語言與 GitHub Topics，常見名稱會轉成較好讀的標籤。
  - 版本：最新 Release 的 tag；尚無 Release 顯示「公開原始碼」，已封存如實標示。
  - 許可：GitHub API 回報的許可；未標示或無法識別時如實顯示，不臆造。
- 簡體中文描述與中文 Topic 會以 OpenCC 轉為臺灣繁體用語；英文技術術語保留原詞。
- 缺少描述、語言、Topics 或 Release 的新倉庫仍有完整卡片，使用「原始碼與說明位於倉庫。」「尚未標註技術棧」等如實備援，不產生空欄位。

## 既有專案

`projects.config.json` 的 `pinned` 陣列保留兩個手工精修、含品牌文案與真實截圖的專案，順序固定。若日後想讓某個新專案也使用精修卡片：

1. 把精修 SVG 放到 `assets/`，在 `pinned` 加入它的 `repo`、`asset`、`title`、`alt`。
2. 從 `assets/auto/` 對應的檔案會在下次同步時自動移除。
3. 不想顯示的倉庫可加入 `exclude`；Fork 預設不收錄，可用 `includeForks: true` 改為收錄。

## 自動排程

`.github/workflows/sync-projects.yml` 會：

- 每小時整點後的第 23 分檢查一次公開倉庫（GitHub Actions 佇列可能造成少許延遲）。
- 也在 `scripts/**` 或工作流程本身更新時執行，並支援手動 `workflow_dispatch`。
- 僅在 README 專案區或 SVG 有差異時，用 `github-actions[bot]` 身分提交；不會改動 README 其餘手寫內容。
- 只使用倉庫內建的 `GITHUB_TOKEN`，權限為 `contents: write`。

## 本機執行

```powershell
npm ci
npm test
npm run sync
```

`npm run sync` 需要 Node.js 22。若環境有 `GITHUB_TOKEN` 會自動帶入，以提高 GitHub API 額度；沒有 token 亦可讀取公開資料。
