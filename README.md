# 即時翻譯-奇奇828

Android 翻譯 App（Android 8 以上，64 位元手機），支援 114 種語言。

使用說明：<https://4chi828.github.io/LiveTranslate/>

![畫面](screenshots/preview.png)

## 下載

到 [Releases](https://github.com/4CHI828/LiveTranslate/releases/latest) 下載 `LiveTranslate-chi828-v版本號.apk`，在手機上打開安裝。第一次要允許瀏覽器「安裝未知應用程式」。之後有新版，App 首頁會出現紅色的「更新」。

## 功能

**翻譯**

- **文字翻譯**：邊打邊翻，日文、韓文、泰文等會附拼音。
- **語音翻譯**：按一下說一句，翻完自動唸出來。手機的語音辨識不能用時，會改用離線語音模型。
- **連續翻譯**：麥克風一直聽，話還沒說完就先顯示譯文，說完一句自動接著聽。可以自動朗讀，也可以只看譯文。下載離線語音模型後會一直聽不中斷，每句之間不漏字。
- **雙人對話**：畫面分兩半，上半倒過來給對面的人看，兩邊各按各的麥克風；有離線語音模型就能免按，自動分辨誰在說話。整段對話可以分享。
- **拍照翻譯**：譯文蓋在圖上，外幣價格旁邊標出台幣。點照片可以放大，再點上面的字能看原文、朗讀和複製。認字在手機上離線處理，照片不會上傳、不會保存。
- **螢幕翻譯**：懸浮按鈕，在任何 App 上翻譯目前的畫面。
- **即時字幕**：浮在影片或直播上面，翻譯手機播放的聲音或麥克風聽到的聲音。字幕框可以拖曳、調高度和字體。
- **離線翻譯**：下載語言後沒網路也能翻，共 28 種（其中 17 種只能「翻成」該語言）。
- **官方翻譯服務**：可以填自己申請的 DeepL 或 Google Cloud 金鑰。金鑰加密存在手機裡，不會進備份檔。
- **固定譯名**：人名、店名、專有名詞指定要翻成什麼。

**方便使用**

- **常用句和收藏**：內建 43 句，英、日、韓文離線可看；其他語言第一次連網翻好後就能離線看。可以用中文或外文搜尋。
- **放大給對方看**：譯文全螢幕大字，可以倒轉。
- **在別的 App 選字翻譯**：反白文字後選「翻譯」，或把文字、圖片分享過來。
- **長按桌面圖示**：直接進拍照、語音、連續、對話。
- **紀錄**：自動存在手機裡，最多 500 筆，可以分類、搜尋、匯出成文字檔。
- **語言選單**：中文、英文都能搜尋，最近用過的排前面。
- **背景下載**：下載模型時可以離開 App，進度在通知列，斷掉會接著下載。
- **朗讀**：四種速度，可以關掉翻完自動唸，放大畫面另有「慢速」。
- **自動分方向**：原文選「自動偵測」時，打外文翻成中文、打中文翻成最近用的外文。
- **單字查詢、確認意思**：查單字會列出詞性和其他譯詞；「確認意思」把譯文翻回來檢查。
- **台幣換算**：照片、文字、語音、連續翻譯和對話裡的外幣金額，都會標出約多少台幣。
- **長文**：一次最多 20,000 字，自動分段。翻過的句子不重複送出，沒網路時會從紀錄和收藏找回來。
- **我的常用句**：自己加中文句子，換任何語言都會自動翻好存起來。
- **出國前一次準備好**：設定 → 離線翻譯，列出一種語言離線要用的東西，一次下載。
- **備份還原**：紀錄、收藏、固定譯名、常用句、設定存成一個檔；還原是合併，不會蓋掉現有的。
- **運作紀錄**：記步驟、錯誤和閃退原因，可以複製；不記翻譯內容。
- **平板**：畫面預設放大，橫放時原文和譯文、照片和清單左右並排。
- **畫面大小、配色**：A-、A+ 調整整個畫面，8 種顏色，淺色、深色、跟隨系統。底色和框線會跟著主色一起變，懸浮字幕也用同一個強調色。
- **設定**：12 個功能區塊，直接看到每項的狀態，點進去才是內容；平板橫放時左邊區塊、右邊內容。
- **權限檢查、語音套件**：檢查問題、直接下載語言套件。
- **App 內更新**：GitHub 有新版時首頁出現紅色「更新」。

## 限制

- 主要用 Google 翻譯的免費網頁介面，不是官方提供給 App 的服務，可能限流或失效。連不上時先用離線翻譯，再用 MyMemory（每天約 5,000 字元）。
- 語音由手機上的語音辨識服務處理（優先用 Google）；即時字幕聽手機聲音時用離線模型，支援中文、粵語、英文、日文、韓文，要先下載 163 MB。
- 有些 App 不讓別人擷取畫面或聲音（例如付費影音、銀行），螢幕翻譯和字幕就沒有作用。
- 拍照內建中文、日文和用英文字母的語言；韓文、泰文、俄文等、希臘文、坦米爾文、泰盧固文要另外下載（8 到 13 MB）。阿拉伯文、印地文等還不支援。
- 免按對話和不中斷聆聽只支援中文、粵語、英文、日文、韓文。
- 「聽」的語音套件要 Android 13 以上；懸浮翻譯要 Android 10 以上。
- 匯率每天更新一次，只供參考。

## 編譯

```
sudo apt install aapt apksigner zipalign dalvik-exchange openjdk-21-jdk
ANDROID_JAR=/路徑/android-34/android.jar ./build.sh
```

`android.jar` 在 Android SDK 的 `platforms/android-34`；設好 `ANDROID_HOME` 就不用指定。

簽章金鑰放在專案外的 `../signing`（`livetranslate.jks`、`password.txt`），也可以用 `SIGNING_DIR` 指定。**不要把金鑰放進公開的 repo。** 之後的版本要用同一把金鑰簽，手機才能直接更新。

改版時同時修改 `AndroidManifest.xml` 的版本號和 `assets/core.js` 的 `VERSION`。App 內更新看的是 `assets/index.html` 裡 `REPO` 的 GitHub Releases。

## 自動打包

`.github/workflows/build.yml` 會用 repo 的 Secrets `KS_B64`（金鑰檔的 base64）和 `KS_PASS`（密碼）簽署。

- 推送到 `main`：打包，APK 在該次執行的 Artifacts。repo 變數 `AUTO_RELEASE` 是 `true` 時，版本號還沒發布過就會直接發布。
- 沒有打開 `AUTO_RELEASE` 時：改好版本號和 `RELEASE.md`，到 Actions →「自動打包」→ Run workflow，或推送 `v版本號` 標籤。簽章不對、版本號重複或說明沒更新都會停下來，不會發布。

說明網頁在 `docs/`，推送後 `.github/workflows/pages.yml` 會自動部署。

## 測試

`node test.mjs`（需要 playwright，會真的跑認字模型）。用 `MODEL_DIR` 指定放離線翻譯模型的資料夾，會連離線翻譯一起測。

## 檔案

- `assets/core.js` 語言、翻譯、麥克風、匯率（兩個畫面共用）
- `assets/index.html` App 主畫面，`assets/overlay.html` 懸浮視窗
- `assets/ocr.js` 認字，`assets/offline.js` 離線翻譯，`assets/phrases.js` 常用句
- `Core.java` 系統功能，`MainActivity.java` 主畫面，`OverlayService.java` 懸浮視窗，`Cue.java` 內部聲音辨識，`Models.java`、`DownloadService.java` 模型下載，`Keys.java` 金鑰加密，`Log.java` 運作紀錄

## 使用的第三方元件

- 認字模型 PP-OCRv6 small、PP-OCRv5 mobile（Baidu PaddleOCR，經 RapidOCR 轉檔），Apache-2.0
- onnxruntime-web 1.31.1（Microsoft），MIT
- fxtranslate 0.5.1（離線翻譯引擎），MPL-2.0；翻譯模型 Mozilla Firefox Translations，MPL-2.0，使用時才下載
- sherpa-onnx 2.0.4（離線語音辨識），Apache-2.0；SenseVoice 模型依 FunASR 模型授權，使用時才下載
- Silero VAD（人聲偵測），MIT
- 簡繁轉換字典 OpenCC，Apache-2.0
- Overpass 字型，SIL OFL 1.1
- 匯率資料：[Exchange Rate API](https://www.exchangerate-api.com)

授權全文在 `assets/licenses/`。
