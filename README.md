# 潛水員的日記 | Dive Notes

真正可操作的第一階段網站：**潛水日誌**。以 HTML、CSS、JavaScript 建立，不需要 Node.js、Python、資料庫伺服器或 API 金鑰，適合直接部署 GitHub Pages。

## 已實作

- 響應式首頁、潛水統計、最近紀錄
- 新增潛水日誌、編輯、刪除、查看詳細內容
- 日期、潛點、區域、岸潛/船潛/夜潛、深度、時間、水溫、能見度、氣瓶壓力、心情、海洋生物、心得
- 上傳一張照片（在瀏覽器中自動縮小）
- 搜尋日誌、日期/深度排序
- 本地文字草稿產生器（**不是**生成式 AI；尚未接 LLM）
- JSON 完整備份/匯入、CSV 匯出（日誌頁提供各自的按鈕）
- 旅行規劃頁面預覽（**第二階段才會實作規劃演算法與 AI**）

## 本地預覽

最簡單：開啟 `index.html`。或在資料夾執行：

```sh
python3 -m http.server 8000
```

前往 `http://localhost:8000`。

## GitHub Pages 部署

1. 在 GitHub 新增 repository，例如 `dive-notes`。
2. 上傳本資料夾內的 `index.html`, `styles.css`, `app.js`, `assets/`, `.nojekyll` 等檔案到儲存庫根目錄。
3. 儲存庫 → **Settings** → **Pages** → **Build and deployment** → **Deploy from a branch** → 選擇 `main` 與 `/(root)` → **Save**。
4. 開啟 GitHub 提供的 `https://你的帳號.github.io/dive-notes/` URL。

## 資料限制與資安提醒

- 日誌目前透過 **localStorage** 儲存在使用網站的**同一個瀏覽器、同一個裝置**，不是雲端資料庫。若清除網站資料、換瀏覽器或換裝置，紀錄不會自動同步。
- 照片為了避免佔用瀏覽器儲存空間，會縮成較小尺寸；資料量多時，請定期下載 JSON 備份。
- 頁面第一次打開會放入三篇明確標示的**示範日誌**，可自行編輯或刪除；不是使用者真實紀錄。
- **不要把 Gemini API Key 寫進 GitHub Pages 的前端 JS**。真正的 AI 功能應透過安全後端/代理服務串接，避免金鑰洩漏。
- 此版本屬個人原型，非潛水安全或減壓計算系統。

## 專案結構

```
index.html
styles.css
app.js
assets/
  underwater.svg
  reef-card.svg
  favicon.svg
.nojekyll
README.md
```

## 開啟網站後的驗收步驟

1. 首頁點「記錄一次潛水」，填入日期與潛點，按「儲存這篇日記」。
2. 到「我的潛水日誌」，確認新增的紀錄可以找到、查看及編輯。
3. 重新整理網頁，檢查剛才新增的紀錄是否仍存在。
4. 搜尋地區或潛點、切換排序，確認清單正確變化。
5. 點「匯出備份」下載 JSON，必要時使用「匯入備份」復原。
6. 在手機瀏覽器測試選單、表單捲動和卡片排列。

**自動檢查範圍**：已通過 JavaScript 語法、HTML 唯一 ID、CSS 語法、啟動/新增/儲存/搜尋/刪除的模擬測試。由於執行環境限制，未完成真正的瀏覽器端到端測試；公開部署後仍需人工驗收。
