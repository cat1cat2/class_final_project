# 分帳小幫手｜Project B 前端與 Firebase

本資料夾包含系統規格書、HTML/CSS/JavaScript 前端、Firestore 建立者資料層，以及 Firebase Cloud Functions 後端原始碼，對應 Project B。

## 開啟預覽

ES Modules 不能直接用 `file://` 開啟。請在這個資料夾執行 `python -m http.server 8000`，再開啟 `http://localhost:8000`。有網路時會載入 Google Fonts 和 Firebase SDK。

## 可操作內容

- 總覽、進行中活動、歷史紀錄與活動明細
- 建立分帳及平均分配整數餘額
- 跨帳號邀請加入（姓名必填、Email 選填；訪客資料只讀且不含 Email）
- 修改分攤並檢查總額
- 記錄部分付款與更新尚欠金額
- 分享／關閉加入連結
- 建立者為成員設定／清除提醒 Email
- 首次、手動與 48 小時自動 Email 提醒（需完成後端與寄件服務設定後才會寄信）
- Firebase Authentication Google 登入
- Firestore 儲存活動與成員分攤（僅活動建立者可直接讀寫）
- Callable Functions 透過隨機權杖提供參與者唯讀檢視，不把 Email 回傳給參與者

## Firebase 設定狀態

- Firestore Standard 已建立於 `asia-east1`。
- Firebase Authentication 的 Google 提供者已啟用。
- Firebase Web App 已註冊，GitHub Pages 網域已加入授權網域。
- `firebase.js` 保存 Web SDK 公開設定；資料權限由 `firestore.rules` 管理。
- `functions/` 已準備加入連結、訪客唯讀、Resend Email 與排程的後端程式碼；尚未部署到 Firebase。
- GitHub Pages 只提供靜態前端；Cloud Functions 需要 Firebase Blaze 方案。啟用計費前請由帳戶持有人／家長先確認計費設定與用量預算。
- Email 目前尚未實際寄送：需要 Resend 帳戶、驗證寄件網域與 API Key。API Key 只能設為 Firebase Secret，不能放進前端或提交到 Git。

## 目前可用範圍與限制

- Google 登入後可建立活動；建立者可查看及更新自己的活動，資料保存於 Firestore。
- 尚未部署 Functions 前，跨帳號加入、訪客查看與郵件寄送不可用；前端呼叫後端會顯示部署相關錯誤。
- Functions 部署且設定 Resend 後，邀請連結可加入；訪客權限只保存在加入時使用的瀏覽器。清除瀏覽器資料會失去訪客查看權限。
- 首次 Email 成功寄出後，排程約 48 小時後檢查未結清成員，最多自動提醒一次；建立者也可手動選人寄送。
- Firestore Security Rules 已在 Firebase Console 發布；本資料夾的 `firestore.rules` 是對應版本。規則只開放建立者操作活動文件。
- 舊版瀏覽器展示資料不會自動搬到 Firestore。

## Functions 與 Email 部署準備

部署前需要 Node.js 22、Firebase CLI、可部署 Functions 的 Firebase Blaze 專案，以及 Resend 已驗證的寄件網域。請由專案帳戶持有人確認 Firebase 計費／預算；未完成設定前保持目前 Functions 未部署。

1. 在 Resend 驗證寄件網域，取得 API Key。
2. 在專案根目錄安裝後端依賴：`cd functions`、`npm install`，再回到根目錄。
3. 設定私密金鑰：`firebase functions:secrets:set RESEND_API_KEY`，依提示貼上 API Key。
4. 複製 `functions/.env.example` 為 `functions/.env`，將 `RESEND_FROM_EMAIL` 設成 Resend 驗證過的寄件地址。`.env` 已列入忽略，不要提交。
5. 登入正確 Firebase 專案並確認專案 ID 後部署：`firebase deploy --only functions,firestore:rules`。
6. 從 GitHub Pages 實際測試登入、建立邀請、加入、原瀏覽器唯讀、首次寄信、手動寄信與 48 小時排程。

部署命令會建立雲端資源並可能產生費用；未經帳戶持有人確認不要啟用計費或部署。

## 發佈進度

- 功能分支 `feat/guest-join-email` 已推送至 GitHub，包含 Functions 與前端更新。
- GitHub Pages 目前仍由 `main` 分支根目錄發佈；合併功能分支後，Pages 會自動更新前端。
- 建議先完成上方 Functions 與 Email 設定，部署後端並確認邀請、訪客唯讀和寄信都正常，再合併到 `main`，讓正式頁面顯示完整功能。
- 若要先做沒有後端連線的 UI 預覽，可以合併；登入與舊有建立者活動應可使用，但邀請／Email 會顯示後端尚未部署的提示。

系統需求與完整規格見 [SYSTEM_SPEC.md](SYSTEM_SPEC.md)。

## 重設展示資料

在瀏覽器開發者工具 Console 執行：

```js
localStorage.removeItem('split-helper-demo-v1'); location.reload();
```
