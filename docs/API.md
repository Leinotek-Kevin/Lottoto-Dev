# Lottoto-API 規格文件

**正式網址：https://lottoto.leinotek.com**
**測試網址：https://dev.lottoto.leinotek.com**

**文件版本：2026/12/24**

## :pushpin: 本版變更

| 類別 | 項目 | 變更內容 |
| ---- | ---- | -------- |
| 修改 | 全部獎號 | 期數 `issue` 由 8 碼改為 9 碼（例：`115000116`），日期 `date` 一律補零為 `YYYY/MM/DD` |
| 修改 | A-1 最新開獎 | 文件補上 `updateTime` 欄位（原本就有回傳） |
| 修改 | A-5 彩券行列表 | 修正標題（原誤植為「取得加碼開獎資訊」），內容不變 |
| 修改 | A-6 歷史紀錄 | 新增參數 `limit`、`since`、`until`；新增回傳 `prizes`（各獎項中獎注數與單注獎金）；資料延長至 2023 年起 |
| 新增 | A-8 買前健檢 | 號碼組合分析，與「如果近 N 個月每期都買」回測 |
| 新增 | A-9 財位投注站 | 依使用者位置與財位方向找附近投注站 |
| 不變 | B-1 星座運勢 | 舊版 app 照常使用；新版 app 改用 B-2 回傳的 `horoscope` |
| 新增 | B-2 今日財運 | 依八字計算今日財位、星等、吉時、幸運數字、幸運色、財神號碼，並附星座運勢 |
| 新增 | C 開獎推播 | 依彩種分 topic，推播資料帶彩種、期數、日期、獎號 |
| 新增 | 防濫用 | A-8、A-9、B-2 每個 IP 每分鐘上限 60 次，超過回 `429` |
| 新增 | C-3 測試推播 | 開發站專用，發到 `test_` 開頭的 topic，不會推給真實用戶 |
| 修改 | 推播測試 API | `/api/cloudmsg/*` 只在開發站啟用，正式站一律回 `404` |

## :memo: 共通說明

- 回傳外層都有 `status`（成功與否）、`message`（訊息）、`data`（資料）。
- 本版新增的 API（A-8、A-9、B-2）**同時接受** `application/json` 與 `x-www-form-urlencoded`。
- 參數錯誤時回 HTTP `400`：`{ "status": false, "message": "錯誤原因" }`。`message` 是給開發者看的說明，不建議直接顯示給用戶。
- 所有計算都在後端完成，app 只負責顯示，不需要自行計算。
- 樂透彩類型代碼：`0` 大樂透、`1` 威力彩、`2` 今彩539、`5` 三星彩、`6` 四星彩。39／49 樂合彩分別使用今彩539、大樂透的獎號。

### 防濫用限制

A-8、A-9、B-2 依來源 IP 限制請求次數：**每支 API 每分鐘 60 次**。超過時回 HTTP `429`：

```json
{ "status": false, "message": "請求太頻繁，請稍後再試" }
```

回應 header 會帶 `Retry-After`（秒），表示多久後可以再試。正常使用不會碰到這個限制；收到 `429` 時，請顯示「請稍後再試」，不要立刻重送。

---

## :memo: A. 樂透

### A-1 取得最新開獎號碼 【修改】
**Method : GET**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/newest**

**Parameters：** 無

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data [{ | |
| &nbsp;&nbsp;type | 樂透彩類型（0:大樂透 1:威力彩 2:今彩539 5:三星彩 6:四星彩） |
| &nbsp;&nbsp;issue | 期數（**9 碼**，例：`115000116`） |
| &nbsp;&nbsp;number | 開獎號碼，逗號分隔（例：`06,10,17,28,30,33`） |
| &nbsp;&nbsp;specialNumber | 特別號碼（大樂透特別號、威力彩第二區；其他彩種為空字串） |
| &nbsp;&nbsp;date | 開獎日期 `YYYY/MM/DD` |
| &nbsp;&nbsp;prizeAmount | 累積金額（大樂透、威力彩才有，其他為空字串） |
| &nbsp;&nbsp;updateTime | 更新時間（毫秒時間戳） |
| }] | |
| config { | |
| &nbsp;&nbsp;storesVersion | 彩券行店舖資料庫版本 |
| &nbsp;&nbsp;updateTime | 設定更新時間（毫秒時間戳） |
| } | |

---

### A-2-1 取得活動橫幅資料
**Method : GET**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/banner-list**

**Parameters：** 無

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data [{ | |
| &nbsp;&nbsp;bannerID | 橫幅活動 id（0:加碼消息 1:官網消息 2:開獎直播） |
| &nbsp;&nbsp;bannerName | 橫幅類型名稱 |
| &nbsp;&nbsp;bannerPhotoUrl | 橫幅照片 |
| &nbsp;&nbsp;directUrl | 導向連結 |
| }] | |

---

### A-2-2 新增或更新活動橫幅（後）
**Method : POST**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/update-banner**

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| bannerID | required | body | 0:三節活動資訊 1:官網消息 2:開獎直播 |
| bannerPhotoUrl | required | body | 橫幅圖片網址 |
| directUrl | optional | body | 橫幅導向網址 |
| bannerName | required | body | 橫幅活動名稱 |

**Response：** 同 A-2-1 的 `data`

---

### A-3-1 取得加碼公告圖片
**Method : GET**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/bonus-placard**

**Parameters：** 無

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data { | |
| &nbsp;&nbsp;photoUrl | 公告圖片 |
| &nbsp;&nbsp;needShow | 是否顯示 |
| } | |

---

### A-3-2 更新加碼公告圖片（後）
**Method : POST**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/bonus-placard**

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| needShow | required | body | 是否要顯示這個公告 |
| photoUrl | required | body | 公告圖片 |

**Response：** 同 A-3-1

---

### A-4-1 取得加碼開獎資訊
**Method : GET**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/bonus-info**

**Parameters：** 無

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data { | |
| &nbsp;&nbsp;directUrl | 加碼資訊導向連結 |
| &nbsp;&nbsp;isDragonBoatFestival | 是否顯示端午節加碼 |
| &nbsp;&nbsp;isMoonFestival | 是否顯示中秋節加碼 |
| &nbsp;&nbsp;isNewYear | 是否顯示春節加碼 |
| } | |

---

### A-4-2 新增加碼開獎資訊（後）
**Method : POST**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/bonus-info**

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| directUrl | required | body | 加碼資訊導向連結 |
| festivalID | required | body | 節慶 id（0:新年加碼 1:端午加碼 2:中秋加碼） |
| needShow | required | body | 是否要顯示 |

**Response：** 同 A-4-1

---

### A-5 取得彩券行列表 【修改：僅修正標題】
**Method : GET**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/stores**

**Parameters：** 無

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data [{ | |
| &nbsp;&nbsp;name | 彩券行名稱 |
| &nbsp;&nbsp;location | 彩券行地址 |
| &nbsp;&nbsp;latitude | 彩券行緯度 |
| &nbsp;&nbsp;longitude | 彩券行經度 |
| &nbsp;&nbsp;winTime | 彩券行開出大獎次數 |
| }] | |

---

### A-6 獲取各類型歷史開獎紀錄 【修改】
**Method : POST**
**body：x-www-form-urlencoded 或 JSON**
**Route：https://dev.lottoto.leinotek.com/api/lotto/history-record**

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| type | required | body | 0:大樂透 1:威力彩 2:今彩539 5:三星彩 6:四星彩 |
| limit | optional | body | 【新增】回傳期數，正整數，上限 1200 |
| since | optional | body | 【新增】起始日期（含當天），`YYYY/MM/DD` 或 `YYYY-MM-DD` |
| until | optional | body | 【新增】結束日期（含當天），格式同上 |

- 只帶 `type`：維持舊版行為，大樂透、威力彩回傳最近 24 期，其他彩種 30 期。**舊版 app 不受影響。**
- 帶 `since` 或 `until` 而沒帶 `limit`：回傳區間內全部期數（上限 1200）。
- 依期數由新到舊排序。
- 資料從 2023 年 1 月起。
- 格式錯誤回 `400`，例：`日期格式錯誤，請使用 YYYY/MM/DD`、`limit 必須是正整數`。

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data [{ | |
| &nbsp;&nbsp;type | 樂透彩類型 |
| &nbsp;&nbsp;issue | 期數（9 碼） |
| &nbsp;&nbsp;number | 開獎號碼，逗號分隔 |
| &nbsp;&nbsp;specialNumber | 特別號碼 |
| &nbsp;&nbsp;date | 開獎日期 `YYYY/MM/DD` |
| &nbsp;&nbsp;prizeAmount | 累積開獎金額 |
| &nbsp;&nbsp;updateTime | 更新時間（毫秒時間戳） |
| &nbsp;&nbsp;prizes [{ | 【新增】各獎項；大樂透、威力彩、今彩539 才有，三星彩、四星彩為空陣列 |
| &nbsp;&nbsp;&nbsp;&nbsp;name | 獎項名稱（頭獎、二獎 … 普獎） |
| &nbsp;&nbsp;&nbsp;&nbsp;winners | 中獎注數 |
| &nbsp;&nbsp;&nbsp;&nbsp;amount | 單注獎金（元）；頭獎無人中時為 0 |
| &nbsp;&nbsp;}] | |
| }] | |
| config { | |
| &nbsp;&nbsp;storesVersion | 彩券行店舖資料庫版本 |
| } | |

**範例：** `type=0`、`limit=1`

```json
{
  "status": true,
  "message": "成功獲得指定類型歷史紀錄",
  "data": [
    {
      "type": 0,
      "issue": "115000116",
      "number": "06,10,17,28,30,33",
      "specialNumber": "35",
      "date": "2026/12/22",
      "prizeAmount": "1",
      "updateTime": 1797943827548,
      "prizes": [
        { "name": "頭獎", "winners": 1, "amount": 100000000 },
        { "name": "二獎", "winners": 1, "amount": 1540318 },
        { "name": "三獎", "winners": 48, "amount": 34558 },
        { "name": "四獎", "winners": 103, "amount": 10353 },
        { "name": "五獎", "winners": 2172, "amount": 2000 },
        { "name": "六獎", "winners": 2547, "amount": 1000 },
        { "name": "七獎", "winners": 23615, "amount": 400 },
        { "name": "普獎", "winners": 35920, "amount": 400 }
      ]
    }
  ],
  "config": { "storesVersion": 1, "updateTime": 1729489839077 }
}
```

> 開獎當晚，獎號會先更新；`prizes` 要等官方公布各獎項獎金後才會補上，在那之前可能是空陣列。

---

### A-7 更新指定彩券類型資料（後）
**不會發出推播**
**Method : POST**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/update-newest**

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| type | required | body | 0:大樂透 1:威力彩 2:今彩539 5:三星彩 6:四星彩 |
| issue | required | body | 期數 |
| number | required | body | 開獎號碼 |
| specialNumber | required | body | 特別號碼 |
| date | required | body | 開獎日期 |
| prizeAmount | required | body | 累計大獎金額 |

**Response：** `data` 同 A-1 的單筆資料

---

### A-8 買前健檢 【新增】
**Method : POST**
**body：JSON 或 x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/number-check**
**限制：每 IP 每分鐘 60 次**

分析用戶選的號碼組合，並回測「如果近 N 個月每期都買這組號碼」的結果。只回顧過去，不預測下一期。

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| type | required | body | 0:大樂透 1:威力彩 2:今彩539（只支援這三種） |
| numbers | required | body | 選的號碼。JSON 用陣列 `[3,8,12,19,27,41]`；form 用逗號分隔字串 `03,08,12,19,27,41` |
| secondNumber | 威力彩 required | body | 威力彩第二區號碼（1–8），其他彩種不用帶 |
| months | optional | body | 回測幾個月，1–12，預設 3 |

| 彩種 | 號碼個數 | 號碼範圍 | 每注金額 |
| ---- | -------- | -------- | -------- |
| 大樂透 | 6 | 1–49 | 50 元 |
| 威力彩 | 6（第一區）＋ 1（第二區） | 第一區 1–38、第二區 1–8 | 100 元 |
| 今彩539 | 5 | 1–39 | 50 元 |

號碼個數不對、超出範圍、重複，或威力彩沒帶第二區，都會回 `400`。

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data { | |
| &nbsp;&nbsp;type | 樂透彩類型 |
| &nbsp;&nbsp;secondNumber | 威力彩第二區號碼；其他彩種為 `null` |
| &nbsp;&nbsp;months | 回測月數 |
| &nbsp;&nbsp;analysis { | **號碼組合分析（畫面上半部）** |
| &nbsp;&nbsp;&nbsp;&nbsp;numbers | 選的號碼（由小到大） |
| &nbsp;&nbsp;&nbsp;&nbsp;headline | 標題，例：「生日數字偏多，容易撞號」 |
| &nbsp;&nbsp;&nbsp;&nbsp;birthday { count, high, text } | 生日數字（1–31）的個數、是否偏多、顯示文字（例：「5 個，偏多」） |
| &nbsp;&nbsp;&nbsp;&nbsp;oddEven { odd, even, level, text } | 奇數個數、偶數個數、判斷（`normal`、`more_odd`、`more_even`、`all_odd`、`all_even`）、顯示文字（例：「4 比 2，正常」） |
| &nbsp;&nbsp;&nbsp;&nbsp;consecutive { groups, text } | 連號分組（例：`[[12,13,14]]`）、顯示文字（例：「12、13、14」，沒有連號時為「沒有」） |
| &nbsp;&nbsp;&nbsp;&nbsp;sum { value, average, level, text } | 號碼總和、隨機選號的平均值、判斷（`low`、`near`、`high`）、顯示文字（例：「110，比平均 150 低」） |
| &nbsp;&nbsp;} | |
| &nbsp;&nbsp;history { | **回測結果（畫面下半部）** |
| &nbsp;&nbsp;&nbsp;&nbsp;draws | 回測期數（「買 26 期」） |
| &nbsp;&nbsp;&nbsp;&nbsp;from、to | 回測的第一期、最後一期日期 `YYYY/MM/DD` |
| &nbsp;&nbsp;&nbsp;&nbsp;cost | 總花費（元） |
| &nbsp;&nbsp;&nbsp;&nbsp;costPerDraw | 每注金額（元） |
| &nbsp;&nbsp;&nbsp;&nbsp;winCount | 中獎次數（「中 1 次」） |
| &nbsp;&nbsp;&nbsp;&nbsp;totalPrize | 總獎金（元） |
| &nbsp;&nbsp;&nbsp;&nbsp;totalPrizeIncomplete | 有獎項金額未知時為 `true`（見下方說明），此時 `totalPrize` 不含該筆 |
| &nbsp;&nbsp;&nbsp;&nbsp;closest | 最接近的一次（對中最多個的那期，同數時取較近的一期）；一個都沒對中時為 `null`。欄位同下方 `hits` 的單筆 |
| &nbsp;&nbsp;&nbsp;&nbsp;distribution | 對中個數分布：`distribution[i]` 是對中 i 個號碼的期數，長度為號碼個數 + 1。只計一般號碼，不含特別號與第二區 |
| &nbsp;&nbsp;&nbsp;&nbsp;hits [{ | 有中獎的各期，由新到舊 |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;issue、date | 期數、日期 |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;matched | 對中的號碼 |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;matchedCount | 對中個數（一般號碼） |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;extraMatched | 大樂透：特別號在選的號碼中；威力彩：第二區對中 |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;prize | 獎項名稱 |
| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;amount | 單注獎金（元）；未知時為 `null` |
| &nbsp;&nbsp;&nbsp;&nbsp;}] | |
| &nbsp;&nbsp;} | |
| &nbsp;&nbsp;note | 畫面底部說明文字：「過去的結果不影響下一期，每組號碼的中獎機會都一樣。」 |
| } | |

> **獎金未知的情況**：頭獎無人中的那一期沒有頭獎金額，或當期獎金還沒公布。這時 `amount` 為 `null`，`totalPrizeIncomplete` 為 `true`。建議顯示為「頭獎（金額未公布）」。

**範例：** `{ "type": 0, "numbers": [3, 8, 12, 19, 27, 41] }`

```json
{
  "status": true,
  "message": "",
  "data": {
    "type": 0,
    "secondNumber": null,
    "months": 3,
    "analysis": {
      "numbers": [3, 8, 12, 19, 27, 41],
      "headline": "生日數字偏多，容易撞號",
      "birthday": { "count": 5, "high": true, "text": "5 個，偏多" },
      "oddEven": { "odd": 4, "even": 2, "level": "normal", "text": "4 比 2，正常" },
      "consecutive": { "groups": [], "text": "沒有" },
      "sum": { "value": 110, "average": 150, "level": "low", "text": "110，比平均 150 低" }
    },
    "history": {
      "draws": 26,
      "from": "2026/09/25",
      "to": "2026/12/22",
      "cost": 1300,
      "costPerDraw": 50,
      "winCount": 1,
      "totalPrize": 400,
      "totalPrizeIncomplete": false,
      "closest": {
        "issue": "115000095",
        "date": "2026/10/09",
        "matched": [3, 41],
        "matchedCount": 2,
        "extraMatched": true,
        "prize": "七獎",
        "amount": 400
      },
      "distribution": [10, 13, 3, 0, 0, 0, 0],
      "hits": [
        {
          "issue": "115000095",
          "date": "2026/10/09",
          "matched": [3, 41],
          "matchedCount": 2,
          "extraMatched": true,
          "prize": "七獎",
          "amount": 400
        }
      ]
    },
    "note": "過去的結果不影響下一期，每組號碼的中獎機會都一樣。"
  }
}
```

> 「帶入財神給的號碼」請使用 B-2 回傳的 `luckyPicks`。

---

### A-9 財位投注站 【新增】
**Method : POST**
**body：JSON 或 x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/lotto/stores-nearby**
**限制：每 IP 每分鐘 60 次**

從用戶目前位置出發，找指定方位、範圍內的投注站，由近到遠排序。方位通常帶 B-2 回傳的 `wealthDirection`。

用 POST 是為了不讓位置出現在網址與伺服器 log。後端不保存、不記錄用戶位置。

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| latitude | required | body | 用戶目前緯度 |
| longitude | required | body | 用戶目前經度 |
| direction | optional | body | 方位：`N`、`NE`、`E`、`SE`、`S`、`SW`、`W`、`NW`；不帶則不篩方位 |
| radius | optional | body | 搜尋範圍（公尺），1–20000，預設 3000 |
| limit | optional | body | 回傳筆數，1–100，預設 20 |

每個方位涵蓋 45 度，例：`E` 為正東左右各 22.5 度（方位角 67.5°–112.5°）。

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| direction | 本次篩選的方位；沒帶時為 `null` |
| radius | 本次搜尋範圍（公尺） |
| data [{ | 由近到遠 |
| &nbsp;&nbsp;name | 彩券行名稱 |
| &nbsp;&nbsp;location | 彩券行地址 |
| &nbsp;&nbsp;latitude | 彩券行緯度 |
| &nbsp;&nbsp;longitude | 彩券行經度 |
| &nbsp;&nbsp;winTime | 彩券行開出大獎次數 |
| &nbsp;&nbsp;distance | 與用戶的距離（公尺，整數） |
| &nbsp;&nbsp;direction | 彩券行位於用戶的哪個方位 |
| }] | |

> 範圍內該方位沒有投注站時，`data` 為空陣列。建議 app 提示用戶擴大範圍，再帶較大的 `radius` 重新查詢（例：3000 → 10000）。

**範例：** `{ "latitude": 25.0339, "longitude": 121.5645, "direction": "SE", "limit": 2 }`

```json
{
  "status": true,
  "message": "",
  "direction": "SE",
  "radius": 3000,
  "data": [
    {
      "name": "金順旺商行",
      "location": "台北市信義區松仁路210號",
      "latitude": 25.0270283,
      "longitude": 121.568246,
      "winTime": "1",
      "distance": 852,
      "direction": "SE"
    },
    {
      "name": "日發彩券行",
      "location": "台北市信義區吳興街467巷2弄20號",
      "latitude": 25.0236558,
      "longitude": 121.5697986,
      "winTime": "1",
      "distance": 1258,
      "direction": "SE"
    }
  ]
}
```

---

## :memo: B. 運勢

### B-1 獲取指定星座運勢
**Method : POST**
**body：x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/fortune/daily-info**

> 舊版 app 照常使用，內容不變。新版 app 的財運頁請改用 B-2 回傳的 `horoscope`，不需要再呼叫這支。

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| id | required | body | 1:白羊座 2:金牛座 3:雙子座 4:巨蟹座 5:獅子座 6:處女座 7:天秤座 8:天蠍座 9:射手座 10:摩羯座 11:水瓶座 12:雙魚座 |

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data { | |
| &nbsp;&nbsp;elementID | 星座 id |
| &nbsp;&nbsp;elementName | 星座名稱 |
| &nbsp;&nbsp;totalFortuneIndex | 整體運勢指數 |
| &nbsp;&nbsp;loveFortuneIndex | 感情運指數 |
| &nbsp;&nbsp;workFortuneIndex | 工作運指數 |
| &nbsp;&nbsp;healthFortuneIndex | 健康指數 |
| &nbsp;&nbsp;moneyFortuneIndex | 財運指數 |
| &nbsp;&nbsp;communicationFortuneIndex | 商談指數 |
| &nbsp;&nbsp;luckyNumber | 好運數字 |
| &nbsp;&nbsp;luckyColor | 幸運色 |
| &nbsp;&nbsp;noblemanElement | 貴人星座 |
| &nbsp;&nbsp;villainElement | 小人星座 |
| &nbsp;&nbsp;goodLuckWay | 開運方位 |
| &nbsp;&nbsp;luckyTime | 吉時 |
| &nbsp;&nbsp;goodLuckAccessories | 開運飾品 |
| &nbsp;&nbsp;goodLuckFood | 開運食材 |
| &nbsp;&nbsp;tabooToday | 今日禁忌 |
| &nbsp;&nbsp;peachBlossomElement | 桃花星座 |
| &nbsp;&nbsp;elementPeriod | 星座日期 |
| &nbsp;&nbsp;totalFortuneDetail | 整體運勢敘述 |
| &nbsp;&nbsp;loveFortuneDetail | 感情運勢敘述 |
| &nbsp;&nbsp;moneyFortuneDetail | 財運運勢敘述 |
| &nbsp;&nbsp;healthFortuneDetail | 健康運勢敘述 |
| &nbsp;&nbsp;dailySuggestion | 每日建議敘述 |
| &nbsp;&nbsp;recordDate | 星座運勢日期 |
| &nbsp;&nbsp;updateDate | 星座運勢更新日期 |
| } | |

---

### B-2 今日財運 【新增】
**Method : POST**
**body：JSON 或 x-www-form-urlencoded**
**Route：https://dev.lottoto.leinotek.com/api/fortune/daily-wealth**
**限制：每 IP 每分鐘 60 次**

依用戶八字計算今日財運，並附上依生日換算的星座運勢。不需要登入。

- 後端不保存、不記錄生日與性別，每次即時計算。
- 用戶修改生日或時辰後再呼叫一次，就會拿到重新計算的結果。
- 同一人同一天、資料沒改時，結果固定不變。

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| birthday | required | body | 國曆生日 `YYYY-MM-DD`，1900-01-01 到今天 |
| birthHour | optional | body | 時辰代碼 0–12（見下表）；**不知道時帶 `null` 或不帶**，請不要用午時代替 |
| gender | optional | body | `male` 或 `female`。目前不影響任何結果，可照常傳送 |
| date | optional | body | 要查詢的日期 `YYYY-MM-DD`（台灣時間），預設今天；限今天前後 7 天 |

**時辰代碼**（比照 aAibo，標準時間，不做真太陽時）：

| 代碼 | 時辰 | 時間 |
| ---- | ---- | ---- |
| 0 | 早子 | 00:00–00:59 |
| 1 | 丑 | 01:00–03:00 |
| 2 | 寅 | 03:00–05:00 |
| 3 | 卯 | 05:00–07:00 |
| 4 | 辰 | 07:00–09:00 |
| 5 | 巳 | 09:00–11:00 |
| 6 | 午 | 11:00–13:00 |
| 7 | 未 | 13:00–15:00 |
| 8 | 申 | 15:00–17:00 |
| 9 | 酉 | 17:00–19:00 |
| 10 | 戌 | 19:00–21:00 |
| 11 | 亥 | 21:00–23:00 |
| 12 | 晚子 | 23:00–23:59 |

**Response：**

| Name | Description | 畫面 |
| ---- | ----------- | ---- |
| status | 狀態 | |
| message | 訊息 | |
| data { | | |
| &nbsp;&nbsp;date | 查詢日期 `YYYY-MM-DD` | |
| &nbsp;&nbsp;zodiac | 生肖（例：龍） | 免費 |
| &nbsp;&nbsp;dayMaster | 日主（例：辛金） | 免費 |
| &nbsp;&nbsp;hourAssumed | 時辰未知、以中午計算時為 `true`，可提醒用戶補填時辰 | 免費 |
| &nbsp;&nbsp;score | 財運星等，1–5 的整數 | 免費 |
| &nbsp;&nbsp;summary | 一句總評（12 字內） | 免費 |
| &nbsp;&nbsp;wealthDirection | 財位：`N`、`NE`、`E`、`SE`、`S`、`SW`、`W`、`NW` | 免費 |
| &nbsp;&nbsp;wealthDirectionBasis | 財位依據：`eight_white`（八白財星）或 `wealth_god`（財神方位，八白入中宮的日子） | |
| &nbsp;&nbsp;luckyHours [{ start, end }] | 今日吉時，2 個，例：`{ "start": "13:00", "end": "15:00" }` | 解鎖 |
| &nbsp;&nbsp;luckyNumbers | 幸運數字，2 個（1–38） | 解鎖 |
| &nbsp;&nbsp;luckyPicks [{ | 財神號碼：三種彩種各一組完整號碼，供買前健檢「帶入財神給的號碼」使用；已包含 `luckyNumbers` | 解鎖 |
| &nbsp;&nbsp;&nbsp;&nbsp;type | 0:大樂透 1:威力彩 2:今彩539 | |
| &nbsp;&nbsp;&nbsp;&nbsp;numbers | 號碼（由小到大） | |
| &nbsp;&nbsp;&nbsp;&nbsp;secondNumber | 威力彩第二區（只有 type 1 有這個欄位） | |
| &nbsp;&nbsp;}] | | |
| &nbsp;&nbsp;luckyColor { name, hex } | 幸運色，例：`{ "name": "米色", "hex": "#E6D5B8" }` | 解鎖 |
| &nbsp;&nbsp;luckyReason | 幸運色的理由，例：「今天水氣偏重，米色幫你平衡」 | 解鎖 |
| &nbsp;&nbsp;whisper | 財神悄悄話（15 字內） | 解鎖 |
| &nbsp;&nbsp;horoscope { | 星座運勢；當天資料還沒更新時為 `null`，此時只顯示八字財運 | |
| &nbsp;&nbsp;&nbsp;&nbsp;signId | 星座 id（1–12，同 B-1） | |
| &nbsp;&nbsp;&nbsp;&nbsp;sign | 星座名稱 | |
| &nbsp;&nbsp;&nbsp;&nbsp;recordDate | 星座運勢日期 | |
| &nbsp;&nbsp;&nbsp;&nbsp;total { index, detail } | 整體運勢：指數、敘述 | 免費 |
| &nbsp;&nbsp;&nbsp;&nbsp;love { index, detail } | 愛情運勢 | 解鎖 |
| &nbsp;&nbsp;&nbsp;&nbsp;work { index, detail } | 工作運勢；資料來源沒有敘述，`detail` 固定為 `null` | 解鎖 |
| &nbsp;&nbsp;&nbsp;&nbsp;health { index, detail } | 健康運勢 | 解鎖 |
| &nbsp;&nbsp;} | | |
| } | | |

「畫面」欄依產品規劃標示免費或解鎖後顯示。API 一律回傳全部欄位，鎖定由 app 控制。

> 星座運勢只回傳整體、愛情、工作、健康。星座的財運、幸運色、幸運數字、方位、吉時都不回傳，以免和八字結果矛盾。

**範例：** `{ "birthday": "1988-06-15", "birthHour": null, "gender": "male" }`

```json
{
  "status": true,
  "message": "",
  "data": {
    "date": "2026-12-24",
    "zodiac": "龍",
    "dayMaster": "辛金",
    "hourAssumed": true,
    "score": 3,
    "summary": "平穩的一天，隨緣就好",
    "wealthDirection": "SE",
    "wealthDirectionBasis": "eight_white",
    "luckyHours": [
      { "start": "13:00", "end": "15:00" },
      { "start": "19:00", "end": "21:00" }
    ],
    "luckyNumbers": [9, 35],
    "luckyPicks": [
      { "type": 0, "numbers": [9, 24, 25, 30, 34, 35] },
      { "type": 1, "numbers": [4, 5, 9, 14, 15, 35], "secondNumber": 5 },
      { "type": 2, "numbers": [4, 5, 9, 35, 39] }
    ],
    "luckyColor": { "name": "米色", "hex": "#E6D5B8" },
    "luckyReason": "今天水氣偏重，米色幫你平衡",
    "whisper": "量力而為，好運常在",
    "horoscope": {
      "signId": 3,
      "sign": "雙子座",
      "recordDate": "2026-12-24",
      "total": { "index": 4, "detail": "整體運勢敘述……" },
      "love": { "index": 3, "detail": "愛情運勢敘述……" },
      "work": { "index": 4, "detail": null },
      "health": { "index": 3, "detail": "健康運勢敘述……" }
    }
  }
}
```

> 範例中 `horoscope` 的分數與敘述為示意。

---

## :memo: C. 開獎推播（FCM）【新增】

每晚開獎後，後端爬到新獎號就發出推播（約 20:30 起）。

### C-1 Topic

| Topic | 彩種 | 說明 |
| ----- | ---- | ---- |
| `newest` | 全部 | **舊版 app 使用**，維持不變 |
| `draw_biglotto` | 大樂透 | 新版 app 使用 |
| `draw_power` | 威力彩 | 新版 app 使用 |
| `draw_539` | 今彩539 | 新版 app 使用 |
| `draw_star` | 三星彩、四星彩 | 新版 app 使用；兩者同時開獎，合併成一則 |

- 新版 app 依用戶勾選的彩種，訂閱對應的 `draw_*` topic。
- **新版 app 請取消訂閱 `newest`**，否則用戶會收到所有彩種的推播，不受勾選影響。
- 後端用 FCM 條件推播（`'newest' in topics || 'draw_xxx' in topics`），同一台裝置同一則推播只會收到一次，不會重複。
- 39／49 樂合彩沒有獨立 topic，請分別對應 `draw_539`、`draw_biglotto`。

### C-2 推播內容

| 欄位 | 內容 |
| ---- | ---- |
| notification.title | 《彩種名稱》 最新獎號更新囉✨（例：《大樂透》 最新獎號更新囉✨） |
| notification.body | 快來看看你有沒有中獎！ |
| data.type | 樂透彩類型（字串，例：`"0"`；三星彩、四星彩為 `"6"`） |
| data.issue | 期數（字串，9 碼） |
| data.date | 開獎日期（字串，`YYYY/MM/DD`） |
| data.number | 開獎號碼（字串，逗號分隔） |

- `data` 的值都是字串，請自行轉型。
- 用戶點推播時，可用 `type` 與 `issue` 直接開啟該期獎號。

### C-3 測試推播（開發站專用）【新增】
**Method : POST**
**body：x-www-form-urlencoded 或 JSON**
**Route：https://dev.lottoto.leinotek.com/api/cloudmsg/test-draw**

用指定彩種最新一期的獎號發出一則測試推播，讓 app 不必等開獎，就能測試訂閱、接收與點擊開啟。

- 只發到 `test_` 開頭的 topic，不會推給真實用戶：

| 正式 topic | 測試 topic |
| ---------- | ---------- |
| `newest` | `test_newest` |
| `draw_biglotto` | `test_draw_biglotto` |
| `draw_power` | `test_draw_power` |
| `draw_539` | `test_draw_539` |
| `draw_star` | `test_draw_star` |

- 測試機請改訂閱測試 topic；訂閱規則和正式 topic 相同（例：同時訂閱 `test_newest` 與 `test_draw_biglotto` 也只會收到一則）。
- 推播內容和 C-2 相同，只有標題前面加上「【測試】」。
- 只在開發站啟用；正式站呼叫會回 `404`。
- 開發站不會發正式推播，每晚開獎時測試機收不到推播，請用這支 API 觸發。

**Parameters：**

| Name | Required/Optional | Parameters post | Note |
| ---- | ----------------- | --------------- | ---- |
| type | required | body | 0:大樂透 1:威力彩 2:今彩539 6:三星彩／四星彩 |

**Response：**

| Name | Description |
| ---- | ----------- |
| status | 狀態 |
| message | 訊息 |
| data { | 實際發出的推播內容 |
| &nbsp;&nbsp;condition | 推播條件，例：`'test_newest' in topics \|\| 'test_draw_biglotto' in topics` |
| &nbsp;&nbsp;notification { title, body } | 通知標題與內容 |
| &nbsp;&nbsp;data { type, issue, date, number } | 推播資料（同 C-2） |
| } | |

**範例：** `type=0`

```json
{
  "status": true,
  "message": "測試推播已發送",
  "data": {
    "condition": "'test_newest' in topics || 'test_draw_biglotto' in topics",
    "notification": {
      "title": "【測試】《大樂透》 最新獎號更新囉✨",
      "body": "快來看看你有沒有中獎！"
    },
    "data": {
      "type": "0",
      "issue": "115000116",
      "date": "2026/12/22",
      "number": "06,10,17,28,30,33"
    }
  }
}
```

> 原本的 `/api/cloudmsg/device`、`/api/cloudmsg/topic` 推播測試 API 也改為只在開發站啟用。

---

###### tags: `Leinotek`、`Lottoto`、`API`
