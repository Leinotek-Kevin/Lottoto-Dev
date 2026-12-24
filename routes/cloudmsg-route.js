const router = require("express").Router();
const cloudmsg = require("../utils/cloudmsg-util");
const Newest = require("../models").newest;

//推播測試用的 API 只在 PUSH_TEST_ENABLED=true 時啟用（開發站用），否則一律回 404
//  正式站不設定：避免任何人不經驗證就對真實用戶發推播
router.use((req, res, next) => {
  if (!cloudmsg.isPushTestEnabled()) {
    return res.status(404).send({ status: false, message: "Not Found" });
  }
  next();
});

//針對設備推播測試
router.post("/device", async (req, res) => {
  let { token } = req.body;

  if (token) {
    const result = await cloudmsg.sendMsgToDevice(token, {
      type: 0,
      number: "1,2,3",
    });

    return res
      .status(200)
      .send({ status: true, message: result ? "推播已經發送" : "發送失敗" });
  } else {
    return res.status(404).send({ status: false, message: "發送失敗" });
  }
});

//針對主題推播測試
router.post("/topic", async (req, res) => {
  let { topic } = req.body;

  if (topic) {
    const result = await cloudmsg.sendMsgToTopic(topic, {
      type: 0,
      number: "1,2,3",
    });

    return res
      .status(200)
      .send({ status: true, message: result ? "推播已經發送" : "發送失敗" });
  } else {
    return res.status(404).send({ status: false, message: "發送失敗" });
  }
});

//開獎推播測試：拿指定彩種最新一期的獎號，發到 test_ 開頭的 topic
//  參數：type  0 大樂透、1 威力彩、2 今彩539、6 三星彩／四星彩
//  app 測試機訂閱 test_newest 或 test_draw_biglotto、test_draw_power、
//  test_draw_539、test_draw_star，收到的內容和正式推播相同，只是標題加上【測試】
router.post("/test-draw", async (req, res) => {
  const type = Number(req.body.type);
  if (!cloudmsg.DRAW_TOPICS[type]) {
    return res.status(400).send({
      status: false,
      message: "type 必須是 0 大樂透、1 威力彩、2 今彩539、6 三星彩／四星彩",
    });
  }

  try {
    const draw = await Newest.findOne({ type }).lean();
    if (!draw) {
      return res.status(404).send({ status: false, message: "查無該彩種的最新獎號" });
    }

    const sent = await cloudmsg.sendTestDrawNotification(draw);
    return res.status(sent.ok ? 200 : 500).send({
      status: sent.ok,
      message: sent.ok ? "測試推播已發送" : "測試推播失敗：" + sent.result,
      data: sent.ok
        ? {
            condition: sent.condition,
            notification: sent.message.notification,
            data: sent.message.data,
          }
        : null,
    });
  } catch (e) {
    console.log("測試推播失敗：" + e.message);
    return res.status(500).send({ status: false, message: "Server Error" });
  }
});

module.exports = router;
