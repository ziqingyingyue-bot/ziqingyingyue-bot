# 致謝與第三方引用

這份 GitHub Profile 的原創橫幅、專案卡片、技能面板、狀態列、文案與自動同步腳本由洛影淵（ziqingyingyue-bot）製作。主頁之所以能呈現即時資料徽章、正確的繁體用語與穩定的自動更新，離不開以下開源專案、服務與平台。謹此逐項致謝並標明連結。

## 一、主頁直接使用的徽章與動態資料服務

| 服務／開源專案 | 連結 | 在本主頁中的用途 | 授權／權利說明 |
|---|---|---|---|
| **Shields.io** | [shields.io](https://shields.io/) · [GitHub](https://github.com/badges/shields) | 產生 GitHub、Email 等膠囊徽章 SVG | 開源徽章服務，授權與商標見其倉庫；徽章輸出受其條款約束 |
| **Simple Icons** | [simpleicons.org](https://simpleicons.org/) · [GitHub](https://github.com/simple-icons/simple-icons) | Shields.io 的 GitHub 等品牌圖示來源 | 圖示授權與品牌商標政策見其倉庫；商標歸各品牌所有 |
| **GitHub Readme Stats** | [GitHub](https://github.com/anuraghazra/github-readme-stats) · [官方站點](https://github-readme-stats.vercel.app/) | 動態生成 GitHub 統計徽章（星標、提交、PR、Issue 等） | MIT License；由開源社群維護的公共實例 |
| **GitHub Readme Streak Stats** | [GitHub](https://github.com/DenverCoder1/github-readme-streak-stats) · [官方站點](https://streak-stats.demolab.com/) | 動態生成連續貢獻與最高連續貢獻徽章 | MIT License；由 DenverCoder1 與貢獻者維護 |
| **GitHub** | [github.com](https://github.com/) · [開發者文件](https://docs.github.com/) | 託管個人主頁、專案倉庫、Release、Actions 與動態資料來源 | GitHub 商標與平台服務條款歸 GitHub, Inc.；本主頁非 GitHub 官方產品 |

上述第三方徽章由外部服務即時生成；若服務暫時不可用或快取更新延遲，徽章可能延後顯示。主頁的深海卡片、鯨魚向量、狀態條等皆為本專案原創 SVG，不屬於第三方素材。

## 二、建置與自動同步使用的開源工具

| 工具／套件 | 連結 | 用途 | 授權 |
|---|---|---|---|
| **OpenCC** | [BYVoid/OpenCC](https://github.com/BYVoid/OpenCC) | 簡繁轉換字典與臺灣繁體用語轉換基礎 | Apache-2.0 |
| **opencc-js** | [nk2028/opencc-js](https://github.com/nk2028/opencc-js) · [npm](https://www.npmjs.com/package/opencc-js) | 將 GitHub 專案描述與中文 Topic 自動轉為臺灣繁體 | MIT AND Apache-2.0（依 npm 中繼資料） |
| **Node.js** | [nodejs.org](https://nodejs.org/) · [GitHub](https://github.com/nodejs/node) | 執行 `scripts/sync-projects.mjs` 與測試的 JavaScript 執行環境（≥ 22） | MIT 風格許可 |
| **GitHub Actions** | [功能文件](https://docs.github.com/actions) | 每小時排程、push／手動觸發、產生卡片並以官方 Action 提交更新 | GitHub 平台服務條款 |
| **actions/checkout** | [actions/checkout](https://github.com/actions/checkout) | 工作流程中檢出個人主頁倉庫 | MIT |
| **actions/setup-node** | [actions/setup-node](https://github.com/actions/setup-node) | 工作流程中安裝並切換 Node.js 22 | MIT |
| **npm** | [npmjs.com](https://www.npmjs.com/) · [GitHub](https://github.com/npm/cli) | 安裝 `opencc-js` 並維護依賴鎖檔 | Artistic-2.0（npm CLI） |
| **Git** | [git-scm.com](https://git-scm.com/) | 版本控制與提交；本機推送沿用既有 Git／GitHub CLI 憑證 | GPL-2.0（Git 本體） |

自動同步腳本 `scripts/sync-projects.mjs`、測試 `scripts/test-sync.mjs`、工作流程 YAML、SVG 設計與文案均為本主頁原創；第三方程式僅透過上述工具間接參與，不改變其原有許可。

## 三、字型與渲染

SVG 僅在 `font-family` 中宣告字型候選，不內嵌字型檔；實際顯示由瀏覽器／作業系統使用已安裝字型：

- **Noto Sans TC**（繁體中文候選）：[Noto CJK](https://github.com/notofonts/noto-cjk)，SIL Open Font License 1.1。
- **JetBrains Mono**（等寬候選）：[JetBrains Mono](https://github.com/JetBrains/JetBrainsMono)，SIL Open Font License 1.1。
- **PingFang TC、Microsoft JhengHei、Heiti TC、Cascadia Mono、SF Mono、Consolas、Segoe UI、Ubuntu** 等：屬 Apple、Microsoft、Canonical 等各自平台或系統廠商的字型／商標，本主頁不隨附或再分發其字型檔。
- **GitHub 的 Markdown／SVG 渲染與 Camo 圖片代理**：感謝 GitHub 對 README、SVG、圖片快取與無障礙表格的支援。

## 四、主頁展示的專案

主頁六張專案卡片分別介紹由本人維護的 `shuzi-lingban`、`whale-music-desktop`、`mmd-player-web`、`haut-autologin`、`dsh-kali` 與 `zhixing-banxue`。各個專案內使用的第三方元件、作者、版本與連結，均在各自倉庫的 `ACKNOWLEDGEMENTS.md`／`THIRD-PARTY-NOTICES.md` 中逐項致謝：

- [數字靈伴 · 致謝與開源引用](https://github.com/ziqingyingyue-bot/shuzi-lingban/blob/main/ACKNOWLEDGEMENTS.md)
- [鯨魚音樂桌面版 · 致謝](https://github.com/ziqingyingyue-bot/whale-music-desktop/blob/main/ACKNOWLEDGEMENTS.md)
- [MMD 播放器 · 致謝](https://github.com/ziqingyingyue-bot/mmd-player-web/blob/main/ACKNOWLEDGEMENTS.md)
- [HAUT 校園網自動登入 · 致謝](https://github.com/ziqingyingyue-bot/haut-autologin/blob/main/ACKNOWLEDGEMENTS.md)
- [dsh-kali · 致謝](https://github.com/ziqingyingyue-bot/dsh-kali/blob/main/ACKNOWLEDGEMENTS.md)
- [行知伴學 · 致謝](https://github.com/ziqingyingyue-bot/zhixing-banxue/blob/main/ACKNOWLEDGEMENTS.md)

## 五、邊界與再次致謝

- 本主頁的原創文字、SVG 視覺與同步腳本同樣僅供非商業展示與學習；第三方連結、徽章、字型與服務的權利歸各自所有者，本主頁不為其背書或再授權。
- 若動態徽章服務變更 API、主題顏色或可用性，以服務方最新政策為準；來源連結與致謝不因介面調整而移除。
- 再次感謝所有開源作者、維護者、翻譯者、測試者、GitHub 平台與提供公共實例的志願者。你們的工作讓一份靜態 README 也能擁有呼吸與回聲。
