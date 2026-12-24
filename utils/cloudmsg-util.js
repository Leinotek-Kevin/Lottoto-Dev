const admin = require("./checkAdmin-util");
const typeNames = ["大樂透", "威力彩", "今彩539", "", "", "三星彩", "四星彩"];

//推播開關：設定 PUSH_ENABLED=false 時不發推播（開發站、本機測試用）
//  預設照常發送，正式站不需要設定
const isPushEnabled = () =>
  String(process.env.PUSH_ENABLED || "").trim().toLowerCase() !== "false";

//—— 開獎推播：依彩種分 topic ——
//  舊版 app 訂閱 LEGACY_TOPIC（全部彩種）；新版 app 依用戶勾選訂閱各彩種 topic
//  用 FCM 條件推播（'newest' in topics || 'draw_xxx' in topics）：
//    同一支手機就算兩個 topic 都有訂閱，也只會收到一次
//  39 樂合彩、49 樂合彩與今彩539、大樂透同號碼，app 端訂閱對應的 topic 即可
//  三星彩與四星彩同時開獎，合併成一則（以四星彩 type 6 觸發，三星彩 type 5 不發）
const LEGACY_TOPIC = "newest";
const DRAW_TOPICS = {
  0: { topic: "draw_biglotto", name: "大樂透" },
  1: { topic: "draw_power", name: "威力彩" },
  2: { topic: "draw_539", name: "今彩539" },
  6: { topic: "draw_star", name: "三星彩、四星彩" },
};

//測試推播：topic 一律加上這個前綴（test_newest、test_draw_biglotto …）
//  app 測試版訂閱加了前綴的 topic，就能完整測試訂閱邏輯，不會推給真實用戶
const TEST_TOPIC_PREFIX = "test_";
const isPushTestEnabled = () =>
  String(process.env.PUSH_TEST_ENABLED || "").trim().toLowerCase() === "true";

/**
 * 組出開獎推播訊息；不需推播的彩種回 null
 *  data 欄位一律為字串（FCM 規定）；不可帶 topic 欄位：
 *  舊版 Android 收到 data.topic === "newest" 時會自行再顯示一則通知，造成重複
 * @param {{type:number|string, issue:string, date:string, number:string}} draw
 * @param {{test?: boolean}} [options]  test：發到測試 topic，標題加上【測試】
 */
function buildDrawMessage({ type, issue, date, number }, { test = false } = {}) {
  const target = DRAW_TOPICS[Number(type)];
  if (!target) return null;

  const prefix = test ? TEST_TOPIC_PREFIX : "";
  return {
    condition: `'${prefix}${LEGACY_TOPIC}' in topics || '${prefix}${target.topic}' in topics`,
    notification: {
      title: `${test ? "【測試】" : ""}《${target.name}》 最新獎號更新囉✨`,
      body: "快來看看你有沒有中獎！",
    },
    data: {
      type: String(Number(type)),
      issue: String(issue ?? ""),
      date: String(date ?? ""),
      number: String(number ?? ""),
    },
  };
}

class CloudMsgService {
  // 發送推播(針對設備)
  static async sendMsgToDevice(token, data) {
    let { type, number } = data;

    const message = {
      token: token, // 設備的 FCM token
      notification: {
        title: typeNames[Number(type)] + "開獎囉！",
        body: "快來看看有沒有中獎喔！",
      },
      data: {
        type: type.toString(),
        number: number,
      },
    };

    // 發送到指定設備
    try {
      const response = await admin.messaging().send(message);
      console.log("推播設備成功：" + message.notification.title, response);
      return true;
    } catch (e) {
      console.log("推播設備失敗", e);
      return true;
    }
  }

  // 發送推播(針對主題)
  static async sendMsgToTopic(topic, newData) {
    let { type, number } = newData;

    if (!isPushEnabled()) {
      console.log(`推播已停用（PUSH_ENABLED=false），略過 topic=${topic} type=${type}`);
      return "推播已停用";
    }
    let typeName = typeNames[Number(type)];

    if (type == 5) {
      //三星彩不發推播
      return "不發推播";
    }

    if (type == 6) {
      typeName = "三星彩,四星彩";
    }

    const message = {
      notification: {
        title: "《" + typeName + "》" + " 最新獎號更新囉✨",
        body: "快來看看你有沒有中獎！",
      },
      data: {
        type: type.toString(),
        number,
      },

      topic: topic, // 指定主題
    };

    let msgResult = "";

    // 發送到指定主題
    try {
      const response = await admin.messaging().send(message);
      console.log("推播主題成功" + message.notification.title, response);
      msgResult = "成功推播";
    } catch (e) {
      console.log("推播主題失敗", e);
      msgResult = "失敗推播 " + e;
    }
    return msgResult;
  }
}

// 發送開獎推播（依彩種條件推播，舊版 newest 訂閱者也會收到）
async function sendDrawNotification(draw) {
  const message = buildDrawMessage(draw);
  if (!message) return "此彩種不發推播";

  if (!isPushEnabled()) {
    console.log(`推播已停用（PUSH_ENABLED=false），略過 ${message.condition}`);
    return "推播已停用";
  }

  try {
    const response = await admin.messaging().send(message);
    console.log(`開獎推播成功：${message.notification.title} ${draw.issue}`, response);
    return "成功推播";
  } catch (e) {
    console.log("開獎推播失敗", e);
    return "失敗推播 " + e;
  }
}

// 發送測試開獎推播：只發到 test_ 開頭的 topic，不受 PUSH_ENABLED 影響
//  呼叫端須先確認 isPushTestEnabled()
async function sendTestDrawNotification(draw) {
  const message = buildDrawMessage(draw, { test: true });
  if (!message) return { ok: false, result: "此彩種不發推播" };

  try {
    const response = await admin.messaging().send(message);
    console.log(`測試推播成功：${message.condition} ${draw.issue}`, response);
    return { ok: true, result: response, condition: message.condition, message };
  } catch (e) {
    console.log("測試推播失敗", e);
    return { ok: false, result: String(e) };
  }
}

CloudMsgService.sendDrawNotification = sendDrawNotification;
CloudMsgService.sendTestDrawNotification = sendTestDrawNotification;
CloudMsgService.isPushTestEnabled = isPushTestEnabled;
CloudMsgService.TEST_TOPIC_PREFIX = TEST_TOPIC_PREFIX;
CloudMsgService.buildDrawMessage = buildDrawMessage;
CloudMsgService.DRAW_TOPICS = DRAW_TOPICS;
CloudMsgService.LEGACY_TOPIC = LEGACY_TOPIC;

module.exports = CloudMsgService;
