# 分帳小幫手｜Project B 前端與 Firebase

本資料夾包含系統規格書、HTML/CSS/JavaScript 前端與 Firebase Web SDK 串接，對應 Project B。

## 開啟預覽

ES Modules 不能直接用 `file://` 開啟。請在這個資料夾執行 `python -m http.server 8000`，再開啟 `http://localhost:8000`。有網路時會載入 Google Fonts 和 Firebase SDK。

## 可操作內容

- 總覽、進行中活動、歷史紀錄與活動明細
- 建立分帳及平均分配整數餘額
- 參與者加入流程（姓名必填、Email 選填）
- 修改分攤並檢查總額
- 記錄部分付款與更新尚欠金額
- 分享／關閉加入連結
- 模擬首次、48 小時自動、手動 Email 提醒
- Firebase Authentication Google 登入
- Firestore 儲存活動與成員分攤（僅活動建立者可讀寫）

## Firebase 設定狀態

- Firestore Standard 已建立於 `asia-east1`。
- Firebase Authentication 的 Google 提供者已啟用。
- Firebase Web App 已註冊，GitHub Pages 網域已加入授權網域。
- `firebase.js` 保存 Web SDK 公開設定；資料權限由 `firestore.rules` 管理。
- Firestore 目前只接上建立者的活動讀寫。成員跨瀏覽器加入、訪客權限、實際 Email 寄送及 48 小時排程仍待實作；分享加入連結目前不能讓其他使用者讀取 Firestore 活動。

## 目前可用範圍與限制

- Google 登入後可建立活動；建立者可查看及更新自己的活動，資料保存於 Firestore。
- 規則採建立者限定模式。分享連結的加入頁目前是預覽；其他 Google 帳號無法開啟該活動或加入，請勿當成已完成邀請功能。
- Email 欄位與提醒按鈕僅供介面流程展示，不會寄出 Email，也沒有 48 小時背景排程。
- Firestore Security Rules 已在 Firebase Console 發布；本資料夾的 `firestore.rules` 是對應版本。規則只開放建立者操作活動文件。
- 舊版瀏覽器展示資料不會自動搬到 Firestore。

正式要開放成員跨帳號加入前，需先設計受限的參與者存取方式，避免公開活動資料或 Email；不要直接將活動文件改成匿名可讀寫。

系統需求與完整規格見 [SYSTEM_SPEC.md](SYSTEM_SPEC.md)。

## 重設展示資料

在瀏覽器開發者工具 Console 執行：

```js
localStorage.removeItem('split-helper-demo-v1'); location.reload();
```
