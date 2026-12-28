# 旅伴同步對話的轉送服務

App 的「雙人對話 → 邀請」要用，App 已經填好 `livetranslate-relay.chi828.workers.dev`，一般使用者不用做任何事。它只把加密過的文字轉給同一個房間的手機，看不到內容，也不儲存。對方掃 QR code 打開的網頁也在這裡（`src/join.html`）。

## 自己改版時，部署到你的 Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/4CHI828/LiveTranslate/tree/main/relay)

1. 按上面的按鈕，登入 Cloudflare 和 GitHub，一路用預設值，按部署。
2. 完成後會有一個 `livetranslate-relay.你的帳號.workers.dev` 網址，複製起來。
3. 把網址填進 `assets/more.js` 的 `RELAY`，重新打包 App。

也可以在電腦上執行 `npm install`、`npx wrangler deploy`。

## 安全

- 每次邀請都有新的房間編號和鑰匙。鑰匙在網址的 `#` 後面，瀏覽器不會送到伺服器；訊息用 AES-GCM 加密。
- 拿到 QR code 或連結的人都能加入，不要貼到公開的地方。
- 一個房間最多 10 支手機，開 4 小時就關閉。
- 免費方案每天有 100,000 次請求（2026 年 12 月），超過當天會暫停服務，不會扣款。
