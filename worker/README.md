# 啟用免金鑰 AI 潛水日誌
訪客無需登入或金鑰。管理者需一次設定 Cloudflare 帳號及 Google Gemini 金鑰。Worker + 單一 Durable Object 持久每日配額（UTC 重置、每 IP 10 次、全站 50 次；共享網路共用額度；失敗上游請求也計次）。CORS 只允許網站 origin，不是身份驗證；匿名服務可能被濫用，正式公開可加 Turnstile。只傳送心得，不存日誌或原始 IP；Google API 處理文字。金鑰僅放 Cloudflare Secret。
## 部署
1. 登入 Cloudflare 並啟用 Workers Free，開通 workers.dev 子網域。
2. 於 https://aistudio.google.com/apikey 取得自己的 Gemini API key。
3. 在儲存庫 worker/ 目錄執行 npx wrangler@4 login、npx wrangler@4 deploy、npx wrangler@4 secret put GEMINI_API_KEY。於安全終端提示輸入金鑰，勿放進命令、Git 或聊天。
4. 瀏覽部署網址的 /health，應回傳 {"ready":true}（僅代表設定存在，不是實際生成測試）。
5. 編輯網站根目錄 ai-config.js，把 DIVE_DIARY_AI_ENDPOINT 設為實際 Worker HTTPS 網址加 /polish；更新 index.html 的 ai-config.js 快取版本並提交 main。
6. 部署後使用非敏感心得測試真實 Gemini 回覆。模型不可用時修改 wrangler.toml 的 GEMINI_MODEL。
尚未設定端點時仍可儲存原文，不要求訪客金鑰或顯示假 AI 結果。免費額度依服務商規定。
