const router = require("express").Router();
const Newest = require("../models").newest;
const Record = require("../models").record;
const Banner = require("../models").banner;
const BonusPlacard = require("../models").bonusPlacard;
const BonusInfo = require("../models").bonusInfo;
const Store = require("../models").store;
const CrawerUrl = require("../models").crawerUrl;
const Config = require("../models").config;
const newestCrawer = require("../crawer/force-newest-crawer.js");
const recordCrawer = require("../crawer/record-crawer");
const numberCheck = require("../utils/number-check");
const storesNearby = require("../utils/stores-nearby");
const { createLimiter } = require("../utils/rate-limit");

//A-1 獲取最新的開獎獎號
router.get("/newest", async (req, res) => {
  try {
    const result = await Newest.find({}).sort({ type: 1 });
    const config = await Config.findOne({});

    if (result == null || result.length == 0) {
      return res.status(200).send({
        status: true,
        message: "找不到任何彩券資料喔！",
        data: [],
        config,
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "成功獲取彩券資料",
        data: result,
        config,
      });
    }
  } catch (e) {
    return res.status(404).send({
      status: false,
      message: "伺服器異常！請洽詢後端人員！",
      data: [],
    });
  }
});

//A-2-1 取得活動橫幅列表
router.get("/banner-list", async (req, res) => {
  try {
    const data = await Banner.find({}).sort({ bannerID: 1 });

    if (data == null || data.length == 0) {
      return res.status(200).send({
        status: true,
        message: "查無任何活動 Banner List",
        data: [],
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "成功獲得活動 Banner List",
        data,
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
    });
  }
});

//A-2-2 新增或更新活動橫幅
router.post("/update-banner", async (req, res) => {
  let { bannerID, bannerPhotoUrl, directUrl } = req.body;

  if (!bannerID || bannerID > 3) {
    return res.status(404).send({
      status: false,
      message: "請輸入 BannerID 或 BannerID 有誤！",
    });
  }

  try {
    const bannerName = ["三節活動資訊", "官網消息", "開獎直播"][bannerID];

    const data = await Banner.findOneAndUpdate(
      {
        bannerID,
      },
      {
        bannerID,
        bannerName,
        bannerPhotoUrl,
        directUrl,
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).send({
      status: true,
      message: "更新活動 Banner 成功",
      data,
    });
  } catch (e) {
    return res.status(404).send({
      status: false,
      message: "更新失敗",
      e,
    });
  }
});

//A-3-1 取得加碼公告圖片與是否展示
router.get("/bonus-placard", async (req, res) => {
  try {
    const data = await BonusPlacard.findOne({});

    if (data) {
      return res.status(200).send({
        status: true,
        message: "加碼活動公告圖片是否展示",
        data,
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "查無任何活動公告圖片",
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "server error",
      e,
    });
  }
});

//A-3-2 新增加碼公告圖片與是否展示
router.post("/bonus-placard", async (req, res) => {
  let { needShow, photoUrl } = req.body;

  let placard = new BonusPlacard({
    needShow,
    photoUrl,
  });

  try {
    await BonusPlacard.deleteMany({});
    let savePlacard = await placard.save();

    return res.status(200).send({
      status: true,
      msg: "加碼公告已儲存",
      savePlacard,
    });
  } catch (e) {
    return res.status(500).send({
      status: false,
      msg: "Server Error",
    });
  }
});

//A-4-1 取得加碼開獎資訊
router.get("/bonus-info", async (req, res) => {
  try {
    const data = await BonusInfo.findOne({});

    if (data) {
      return res.status(200).send({
        status: true,
        message: "成功取得加碼開獎資訊",
        data,
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "查無加碼開獎資訊",
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
      e,
    });
  }
});

//A-4-2 新增加碼開獎資訊
router.post("/bonus-info", async (req, res) => {
  let { directUrl, festivalID, needShow } = req.body;
  try {
    if (festivalID > 2) {
      return res.status(404).send({
        status: false,
        message: "festivalID 輸入錯誤",
      });
    }

    let isNewYear = needShow == "1" && festivalID == 0,
      isDragonBoatFestival = needShow == "1" && festivalID == 1,
      isMoonFestival = needShow == "1" && festivalID == 2;

    let bonusInfo = new BonusInfo({
      directUrl,
      isDragonBoatFestival,
      isMoonFestival,
      isNewYear,
    });

    const data = await bonusInfo.save();

    if (data) {
      return res.status(200).send({
        status: true,
        message: "成功新增加碼開獎資訊",
        data,
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "新增失敗",
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
      e,
    });
  }
});

//A-6 取得彩券行列表
router.get("/stores", async (req, res) => {
  try {
    const data = await Store.find({}).sort({ name: 1 });
    if (data) {
      return res.status(200).send({
        status: true,
        message: "成功獲取商家資訊",
        data,
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "查無任何商家資訊",
        data: [],
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
      e,
    });
  }
});

//A-6b 財位投注站：使用者位置往指定方位、範圍內的投注站，由近到遠
//  參數（JSON 或 form）：
//    latitude, longitude  使用者位置（必填）
//    direction            財位 N、NE、E、SE、S、SW、W、NW（選填；不帶則不篩方位）
//    radius               範圍（公尺，預設 3000，上限 20000）
//    limit                筆數（預設 20，上限 100）
//  用 POST 是為了不讓位置出現在網址與 router log；不保存、不記錄位置
const NEARBY_DEFAULT_RADIUS = 3000;
const NEARBY_MAX_RADIUS = 20000;
const NEARBY_DEFAULT_LIMIT = 20;
const NEARBY_MAX_LIMIT = 100;

router.post("/stores-nearby", createLimiter("財位投注站"), async (req, res) => {
  const fail = (message) => res.status(400).send({ status: false, message });
  const optionalInt = (value, def, max) => {
    if (value == null || value === "") return def;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
  };

  const latitude = Number(req.body.latitude);
  const longitude = Number(req.body.longitude);
  if (
    req.body.latitude == null || req.body.latitude === "" ||
    req.body.longitude == null || req.body.longitude === "" ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 || Math.abs(longitude) > 180
  ) {
    return fail("latitude、longitude 格式錯誤");
  }

  const direction = req.body.direction || null;
  if (direction && !storesNearby.DIRECTIONS.includes(direction)) {
    return fail("direction 必須是 N、NE、E、SE、S、SW、W、NW，或不帶");
  }

  const radius = optionalInt(req.body.radius, NEARBY_DEFAULT_RADIUS, NEARBY_MAX_RADIUS);
  if (radius == null) return fail(`radius 必須是 1–${NEARBY_MAX_RADIUS} 的整數（公尺）`);
  const limit = optionalInt(req.body.limit, NEARBY_DEFAULT_LIMIT, NEARBY_MAX_LIMIT);
  if (limit == null) return fail(`limit 必須是 1–${NEARBY_MAX_LIMIT} 的整數`);

  try {
    const candidates = await Store.find(
      storesNearby.boundingBox(latitude, longitude, radius)
    )
      .select("name location latitude longitude winTime")
      .lean();

    const data = storesNearby.filterStores(candidates, {
      latitude,
      longitude,
      direction,
      radiusMeters: radius,
      limit,
    });
    return res.status(200).send({
      status: true,
      message: "",
      direction,
      radius,
      data,
    });
  } catch (e) {
    console.log("財位投注站查詢失敗：" + e.message);
    return res.status(500).send({ status: false, message: "Server Error" });
  }
});

//A-7 取得指定類型的歷史紀錄
//  參數（form / json）：
//    type  彩種代碼（必填）
//    limit 回傳筆數（選填，上限 HISTORY_MAX_LIMIT）
//    since 起始日期 YYYY/MM/DD 或 YYYY-MM-DD（選填，含當天）
//    until 結束日期（選填，含當天）
//  都不帶時，維持舊版行為：大樂透 / 威力彩 24 期，其他 30 期（舊版 app 依賴）
//  有帶 since / until 而沒帶 limit 時，回傳區間內全部（仍受上限保護）
const HISTORY_DEFAULT_LIMIT = { 0: 24, 1: 24 };
const HISTORY_DEFAULT_LIMIT_OTHERS = 30;
const HISTORY_MAX_LIMIT = 1200;

router.post("/history-record", async (req, res) => {
  let { type, limit, since, until } = req.body;

  const sinceDate = since ? recordCrawer.normalizeDate(since) : "";
  const untilDate = until ? recordCrawer.normalizeDate(until) : "";
  if ((since && !sinceDate) || (until && !untilDate)) {
    return res.status(400).send({
      status: false,
      message: "日期格式錯誤，請使用 YYYY/MM/DD",
      data: [],
    });
  }

  let maxCount;
  if (limit != null && limit !== "") {
    maxCount = Number(limit);
    if (!Number.isInteger(maxCount) || maxCount < 1) {
      return res.status(400).send({
        status: false,
        message: "limit 必須是正整數",
        data: [],
      });
    }
    maxCount = Math.min(maxCount, HISTORY_MAX_LIMIT);
  } else if (sinceDate || untilDate) {
    maxCount = HISTORY_MAX_LIMIT;
  } else {
    maxCount = HISTORY_DEFAULT_LIMIT[type] || HISTORY_DEFAULT_LIMIT_OTHERS;
  }

  //日期格式固定為 YYYY/MM/DD，可直接用字串比較
  const query = { type };
  if (sinceDate || untilDate) {
    query.date = {};
    if (sinceDate) query.date.$gte = sinceDate;
    if (untilDate) query.date.$lte = untilDate;
  }

  try {
    const data = await Record.find(query).sort({ issue: -1 }).limit(maxCount);
    const config = await Config.findOne({});

    if (data) {
      return res.status(200).send({
        status: true,
        message: "成功獲得指定類型歷史紀錄",
        data,
        config,
      });
    } else {
      return res.status(200).send({
        status: true,
        message: "查無任何歷史紀錄",
        data: [],
        config: {},
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
    });
  }
});

//A-7b 買前健檢：號碼組合分析＋「如果近 N 個月每期都買」回測
//  參數（JSON 或 form）：
//    type          0 大樂透、1 威力彩、2 今彩539
//    numbers       號碼，陣列 [3,8,12,19,27,41] 或字串 "03,08,12,19,27,41"
//    secondNumber  威力彩第二區（1–8），其他彩種不用帶
//    months        回測幾個月（1–12，預設 3）
//  所有計算都在後端，app 只負責顯示
const CHECK_DEFAULT_MONTHS = 3;
const CHECK_MAX_MONTHS = 12;

//台灣今天往前推 months 個月，回 YYYY/MM/DD（月底日不存在時退到該月最後一天）
function monthsAgo(months) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 - months + 1, 0)).getUTCDate();
  const t = new Date(Date.UTC(y, m - 1 - months, Math.min(d, lastDay)));
  return t.toISOString().slice(0, 10).replace(/-/g, "/");
}

router.post("/number-check", createLimiter("買前健檢"), async (req, res) => {
  const fail = (message) => res.status(400).send({ status: false, message });

  const type = Number(req.body.type);
  const raw = req.body.numbers;
  const numbers = Array.isArray(raw)
    ? raw.map(Number)
    : numberCheck.parseNumbers(raw);
  const secondNumber =
    req.body.secondNumber == null || req.body.secondNumber === ""
      ? null
      : Number(req.body.secondNumber);

  const error = numberCheck.validate(type, numbers, secondNumber);
  if (error) return fail(error);

  let months = CHECK_DEFAULT_MONTHS;
  if (req.body.months != null && req.body.months !== "") {
    months = Number(req.body.months);
    if (!Number.isInteger(months) || months < 1 || months > CHECK_MAX_MONTHS) {
      return fail(`months 必須是 1–${CHECK_MAX_MONTHS} 的整數`);
    }
  }

  try {
    const since = monthsAgo(months);
    const records = await Record.find({ type, date: { $gte: since } })
      .select("issue date number specialNumber prizes")
      .lean();

    const data = {
      type,
      secondNumber: type === 1 ? secondNumber : null,
      months,
      analysis: numberCheck.analyze(type, numbers),
      history: numberCheck.backtest(type, numbers, secondNumber, records),
      note: "過去的結果不影響下一期，每組號碼的中獎機會都一樣。",
    };
    return res.status(200).send({ status: true, message: "", data });
  } catch (e) {
    console.log("買前健檢失敗：" + e.message);
    return res.status(500).send({ status: false, message: "Server Error" });
  }
});

//A-8 更新指定彩券類型資料(不會發推播)
router.post("/update-newest", async (req, res) => {
  let { type, issue, number, specialNumber, date, prizeAmount } = req.body;

  try {
    // 使用 upsert，查詢是否有相同的 type，沒有則新增，有則更新
    const result = await Newest.findOneAndUpdate(
      { type },
      // { type, issue: { $lt: issue } },
      // 查詢條件{type 是主要條件 / issue 是次要條件}
      // 當找不到 type 的時候，就會判定找不到該資料，就執行新增
      // 只有當資料庫中的 issue 小於新 issue 時才更新
      {
        type, // 更新或插入的欄位
        issue,
        number,
        specialNumber,
        date,
        prizeAmount,
      },
      {
        upsert: true, // 如果找不到就新增
        new: true, // 返回更新後的文件
        setDefaultsOnInsert: true, // 插入時應用預設值
      }
    );

    return res
      .status(200)
      .send({ status: true, message: "資料更新成功", result });
  } catch (error) {
    return res
      .status(500)
      .send({ status: true, message: "資料更新失敗", error });
  }
});

//清除資料並重新抓取開獎資料
//這是可以直接抓取最新的開獎資料的API , 與排程的抓取網址不同
router.post("/crawer-newest", async (req, res) => {
  const result = await Newest.deleteMany();
  newestCrawer();
  return res.status(200).send({ status: true, message: "爬蟲資料成功" });
});

//同步歷史開獎紀錄（auzonet 年度頁，以 { type, date } upsert，不會刪除資料）
//  year：選填，西元年；不帶則同步今年
router.post("/crawer-record", async (req, res) => {
  const { year } = req.body;
  const targetYear = year ? Number(year) : recordCrawer.getTaiwanYear();

  if (!Number.isInteger(targetYear) || targetYear < 2004 || targetYear > 2100) {
    return res.status(400).send({ status: false, message: "year 輸入錯誤" });
  }

  try {
    const summary = await recordCrawer.syncYear(targetYear);
    return res
      .status(200)
      .send({ status: true, message: "同步完成", year: targetYear, summary });
  } catch (e) {
    return res.status(500).send({ status: false, message: "同步失敗" });
  }
});

//設置指定爬蟲網址
router.post("/crawer-url", async (req, res) => {
  let { type, url } = req.body;
  try {
    const data = await CrawerUrl.findOneAndUpdate(
      { crawerType: type },
      {
        crawerType: type,
        crawerUrl: url,
      },
      {
        upsert: true, // 如果找不到就新增
        new: true, // 返回更新後的文件
        setDefaultsOnInsert: true, // 插入時應用預設值
      }
    );

    return res.status(200).send({
      status: true,
      message: "網址設置成功",
      data,
    });
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
      e,
    });
  }
});

//刪除所有商店
router.post("/delete-stores", async (req, res) => {
  try {
    await Store.deleteMany({});

    return res.status(200).send({
      status: true,
      message: "刪除完畢",
    });
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error!",
      e,
    });
  }
});

module.exports = router;
