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

## 發布 Firestore 安全規則

目前規則檔是給這個 MVP 使用的原型，限制只有活動建立者能讀寫。尚未部署到 Firebase，也尚未經規則模擬器驗證。先檢查 `firestore.rules`，再用 Firebase CLI 登入並部署：

```powershell
npx -y firebase-tools@latest login
npx -y firebase-tools@latest deploy --only firestore:rules
```

正式上線前，應補齊成員加入與個人資料隔離的規則，並用 Firebase Rules Emulator 驗證。

系統需求與完整規格見 [SYSTEM_SPEC.md](SYSTEM_SPEC.md)。

## 重設展示資料

在瀏覽器開發者工具 Console 執行：

```js
localStorage.removeItem('split-helper-demo-v1'); location.reload();
```
