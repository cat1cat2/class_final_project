# 分帳小幫手｜最終系統規格書

版本 1.2｜Project B。已準備 Firebase 建立者資料層、Callable Functions 邀請／訪客唯讀後端，以及 Resend Email／排程程式碼；Functions 與郵件供應商尚未設定或部署。

## 1. 系統目標

提供手機優先的 Web Application，協助學生與朋友建立用餐分帳、查看每人應付／已付／尚欠金額、記錄部分付款並提醒尚未結清者。第一版使用新台幣整數元，不拆分餐點項目。

## 2. 使用者與權限

| 角色 | 說明與權限 |
|---|---|
| 活動建立者 | 使用 Google 登入；建立活動、邀請成員、設定分攤、記錄或更正付款、寄送提醒、管理加入連結。 |
| 參與成員 | 由活動連結加入，姓名必填、Email 選填；可在加入時使用的原瀏覽器查看活動及個人金額，不能修改分攤或付款。 |

加入者僅能在原加入瀏覽器查看；清除瀏覽資料或換裝置後，第一版不提供復原方式。Email 可填，用於該活動的付款提醒。正式版使用隨機參與者權杖控管讀取權，Firestore 僅保存權杖雜湊值。加入連結只用於加入，不授予管理權。

## 3. 技術架構

| 層 | 技術／責任 |
|---|---|
| 前端 | HTML、CSS、原生 JavaScript，手機優先 RWD，介面與資料服務分層。 |
| 登入 | Firebase Authentication Google 登入；未登入不可建立或管理活動。 |
| 資料庫 | Cloud Firestore；保存活動、成員、付款與通知紀錄。 |
| 部署與版本控制 | GitHub Pages 部署靜態前端，GitHub 管理版本。 |
| 背景排程／寄信 | Cloud Functions v2 排程與 Resend 郵件整合程式碼已備妥；部署前需 Blaze 方案、寄件網域與 Secret 設定，不可把私密金鑰放在前端。 |
| 本次展示資料 | `localStorage` 模擬資料層，可刷新保留；不代表正式權限或雲端同步。 |

## 4. 功能需求與驗收條件

| ID | 功能 | 驗收條件 |
|---|---|---|
| F-01 | Google 登入 | 正式版使用 Firebase Authentication Google provider；未登入不可建立或管理活動。 |
| F-02 | 建立活動 | 可輸入名稱、總額、成員姓名；建立後可產生加入連結；幣別為新台幣。 |
| F-03 | 加入活動 | 加入頁顯示活動資訊；姓名必填、Email 選填；關閉連結後不能加入；重複姓名須提示。 |
| F-04 | 分攤 | 支援平均分及逐人調整；自訂金額合計不等於總額時不可儲存。 |
| F-05 | 平均分零頭 | 使用整數元，餘數依成員順序逐一多分 1 元，總和等於帳單總額。 |
| F-06 | 付款紀錄 | 建立者可分次登記；金額大於 0 且不得超過尚欠金額。 |
| F-07 | 付款狀態 | 顯示應付、已付、尚欠；尚欠為 0 顯示已結清；全員結清後保留歷史並關閉加入連結。 |
| F-08 | 首次 Email | 建立者確認分攤後啟動；寄給有 Email 且尚欠大於 0 的成員。後端程式已備妥，部署與寄件設定完成後才生效。 |
| F-09 | 自動提醒 | 首次寄送成功後約 48 小時檢查；對仍欠款且有 Email 的成員最多寄一次；後端排程已備妥，待部署。 |
| F-10 | 手動提醒 | 顯示對象與尚欠，建立者確認後寄出；後端程式已備妥，待部署。 |
| F-11 | 歷史紀錄 | 已結清活動仍可檢視成員、分攤和付款紀錄。 |
| F-12 | 權限與隱私 | 僅建立者可更改分攤、付款、提醒與連結狀態；未加入者不能看明細；成員不能看到他人 Email。 |
| F-13 | 付款更正 | 正式版保留操作者、時間及原紀錄，不靜默覆蓋。 |

## 5. 操作流程

1. 建立者以 Google 登入，建立活動並輸入總額與成員姓名。
2. 系統提供加入連結；參與者填姓名及選填 Email 後加入。
3. 建立者選擇平均分或調整每人金額；合計正確後確認分攤。
4. 建立者啟動首次通知；正式版寄給有 Email 且尚欠者。
5. 成員付款後，建立者新增付款紀錄；系統更新已付與尚欠。
6. 正式版在 48 小時後最多自動提醒一次；之後建立者可手動提醒。
7. 全員結清後保留歷史紀錄並關閉加入連結。

## 6. 頁面及介面規格

- **總覽**：進行中活動數、待收回總額、活動總數；活動清單、待處理清單、建立入口。
- **建立活動**：名稱、總額、成員姓名；初始金額平均分配。
- **活動明細**：總額、已收、尚欠、連結狀態；成員應付／已付／尚欠；收款、調整分攤、提醒、加入連結管理及活動紀錄。
- **加入活動**：活動名稱、總額、姓名必填、Email 選填及用途說明；已關閉時顯示不能加入。
- **歷史紀錄**：可進入已結清活動檢視明細。
- **RWD**：手機優先；表格可橫向捲動；金額使用數字欄位；狀態不只靠顏色表達；重要操作提供成功與錯誤回饋。

## 7. Firestore 資料結構草案

```text
users/{uid}
  displayName, email, createdAt

activities/{activityId}
  ownerUid, name, totalAmount, currency: "TWD", status,
  joinTokenHash, joinOpen, createdAt, settledAt, initialNoticeSentAt

activities/{activityId}/participants/{participantId}
  displayName, email?, accessTokenHash, allocatedAmount,
  paidAmount, joinedAt, removedAt?

activities/{activityId}/participants/{participantId}/payments/{paymentId}
  amount, recordedBy, recordedAt, note?, reversedAt?

activities/{activityId}/emailLogs/{emailLogId}
  participantId, type, amountSnapshot, sentAt, deliveryStatus,
  providerMessageId?, idempotencyKey
```

金額以整數元儲存。正式寫入須有 Firestore Security Rules 與可信任伺服器端驗證，避免客戶端偽造權限或付款資料。

## 8. 已確認項目與展示預設

- 資料庫選用 Firestore。
- 參與成員在原加入瀏覽器查看；Email 選填，用於活動提醒。
- 課程技術指定：HTML、CSS、JavaScript、Firebase、Google 登入、GitHub Pages、GitHub。
- Firebase 專案已建立 Firestore Standard（`asia-east1`）、啟用 Google 登入、註冊 Web App，並授權 GitHub Pages 網域。
- 目前前端使用 Firebase Web SDK；Firestore 的建立者活動讀寫由 `firestore-service.js` 處理，`firestore.rules` 的建立者限定規則已發布。訪客存取憑證、郵件紀錄子集合預設拒絕直接存取，僅由 Admin SDK Functions 處理。
- `functions/index.js` 已備妥安全邀請權杖、加入驗證、訪客唯讀資料投影、Resend 寄信及 48 小時排程程式碼；Functions 尚未部署，因此邀請與郵件功能目前未上線。
- Functions 部署需要 Blaze 計費方案與 Secret 設定；實際寄信另需 Resend 驗證寄件網域及 API Key。API Key 不得放前端或提交版本庫。
- 訪客加入資料含選填 Email，只回傳名稱和分帳明細；加入者的查看憑證只存於加入時的瀏覽器。清除瀏覽資料將失去查看權限，需重新取得邀請加入。
- 舊版 `localStorage` 展示資料不會自動搬到 Firestore。

## 9. 正式串接前待確認

1. 啟用 Blaze 前確認 Firebase 計費及預算；部署 Functions 並設定 Resend API Secret／驗證寄件網域。
2. 從 GitHub Pages 驗證邀請加入、原瀏覽器唯讀權限、權限撤銷與郵件寄送流程。
3. 帳號刪除、資料保留與備份期限。
4. 已寄通知或已付款後修改分攤的處理流程。

以上事項不阻礙本次前端展示，但需在串接與公開部署前定案。
