# 潛水員的日記 · Dive Notes V1.4

一款 GitHub Pages 上可運作的水彩手帳風潛水網站，包含「我的潛水日誌」與「全球潛旅規劃」兩個功能。

## 1. 潛水日誌（沿用 V1.3）

新增、編輯、刪除、搜尋日誌；水彩動物封面、上傳照片、語音輸入繁中／英文、JSON 備份與 CSV 匯出。個人日誌使用 `localStorage` 的原有鍵 `dive-notes-records-v1` 儲存。**此版本不會清空或覆蓋個人日誌。**

## 2. 全球潛水旅行規劃（新增 V1.4）

- `destinations.js`：20 個代表性潛區的靜態資料庫（包括推薦月份、常見開放／船宿航期、地形、生物、沉船、交通、經驗提醒與外部參考來源）。
- `planner.js`：根據月份、地區、OW／AOW 及主題標籤篩選／排序，顯示 3 個優先探索選項、20 個潛點資料卡、互動地圖、詳情頁與 3／5／7／10 天行程範本。
- `assets/atlas-world.svg`：水彩風世界地圖底圖，地圖標記代表**近似區域位置**，不可作為潛水導航。
- 收藏另外存在 `localStorage` 的 `dive-notes-atlas-favorites-v1`，與個人潛水日誌完全分開。

## 推薦方式與限制

本版以整理好的公開潛水旅遊資料，對「推薦月份、常見可安排月份、主題符合、證照經驗」進行排序；**不是即時潛況預報，也沒有串接 Gemini API**。

OW／AOW 只作為初步探索條件，**不能取代實際經驗、深潛／乾衣／船體穿透／洞穴／強流等專項訓練**。出海前應向當地合格潛店確認現場環境、最新規定、證照、保險與安全能力。

行程範本每日最多安排 2 支 Fun Dive，最後預留不潛水及返程安排。多日潛水後，返程前建議以**至少 24 小時**不水肺潛水的保守間隔規劃，但仍須核對潛水電腦、實際最後出水時間、起飛時間和專業指示。3 天範本特別提醒不足 24 小時則不可照表安排。潛點看到的生物並非保證，航班、住宿、船期、開放規定和即時價格皆需另外確認，因此本版本**不虛構旅費總額**。

## 參考資料

每張潛點詳細頁有「查看資訊來源」連結。資料參考 PADI 潛點資料庫及旅遊指南、菲律賓旅遊資訊、冰島 DIVE.IS 潛水條件，以及 DAN 飛行與潛水安全指引：

- https://www.padi.com/diving-in/raja-ampat/
- https://www.padi.com/diving-in/komodo/
- https://www.padi.com/diving-in/great-barrier-reef/
- https://www.padi.com/diving-in/chuuk-truk-lagoon/
- https://philippines.travel/destinations/moalboal/index
- https://www.dive.is/faq/what-type-of-certification-do-i-need-in-order-to-participate-in-this-tour
- https://dan.org/health-medicine/health-resource/health-safety-guidelines/guidelines-for-flying-after-diving/

潛水季節屬區域性統計概括，資料基準為 2026 年 12 月。這 20 個為**精選代表性潛區**，不是全球排名的客觀前 20 名。

## 部署

儲存庫：`sunnychen950202-svg/dive-notes`。以 GitHub Pages `main` → `/(root)` 發佈。所有程式皆為靜態 HTML/CSS/JS，無需伺服器或 API key。

網站：<https://sunnychen950202-svg.github.io/dive-notes/>

## 程式驗證

執行 `node --check app.js`、`node --check planner.js`、`node --check destinations.js`，並以瀏覽器測試 20 潛區載入、月份與沉船篩選、證照條件、搜尋、收藏、詳情與 5 天行程，以及手機無水平溢出。GitHub Pages 部署成功後仍需在實際 Safari/Chrome 裝置上驗收語音與頁面。

## V1.5 旅行規劃動線（2026-12）

- 旅行規劃入口改成兩大方向：**探索潛點**／**規劃潛旅**。
- 探索潛點先選 **台灣** 或 **國外**。台灣新增綠島、蘭嶼、小琉球、墾丁、東北角龍洞、澎湖六個示範區域；國外保留原有 20 個區域與原始季節資料。台灣頁有獨立水彩示意地圖。
- 規劃潛旅輸入 **旅行區域、出發／結束日期、旅遊人數、總預算上限（可不填）、證照、喜好主題**，依整理資料產生潛區候選與逐日行程草案。
- 不填預算不會推測預算；填入的金額只是**使用者自訂上限**，不是查證過的住宿、機票或潛水報價，也不據此宣稱某地一定符合預算。
- 沒有證照不會排持證者 Fun Dive；OW 只推薦包含 OW 參考潛點的區域，依然必須由當地潛店確認。行程末日不安排水肺潛水，對搭機前間隔提供至少 24 小時的保守提醒；實際規劃仍須參考潛水電腦、減壓與專業指導。
- 所有推薦為**研究資料與簡單排序**，尚未接入即時天氣、潛店預約、價格或 Gemini API。
- 台灣概況來源：<https://divejourney.io/countries/taiwan>、<https://www.padi.com/dive-center/taiwan/52-long-dong/>、<https://www.padi.com/dive-center/taiwan/blue-ocean-house/>，需依官方公告與當地潛店實際情況確認季節和規範。
- 既有本機日誌 `dive-notes-records-v1`、語音輸入與照片／封面功能不修改；不會自動上傳使用者紀錄到 GitHub。


## v1.6 – 想去的地點與每人費用試算

- 規劃潛旅可選「還沒決定」或「已有想去的地點」，後者可輸入既有 26 個潛區／國家，或自訂未收錄地點。若未查得對應潛區，不套用其他地點的季節與潛水資訊，而提供待查證的通用旅程。
- 預算欄位明確改成「每人預算上限（NT$／人）」，旅伴人數只用於推算整團金額。
- 可自行輸入每人整趟交通、住宿、潛水活動、餐飲及其他費用，畫面即時試算每人費用小計與整團小計。
- 所有項目已填時才判斷「估算在預算內」；只要已填小計超出每人預算就判斷已超支；留空代表未估價，不會自動補 0 或猜價格。
- 規劃結果仍是示意行程，搭機前至少保留 24 小時不安排水肺潛水、未持證照不安排持證 Fun Dive。費用為使用者輸入，非即時報價。
- v1.5 與先前版潛水日誌資料、語音辨識、12 種水彩海洋生物封面均保持不變。
