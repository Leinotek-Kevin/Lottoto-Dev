const router = require("express").Router();
const Fortune = require("../models").fortune;
const fortuneCrawer = require("../crawer/fortune-crawer");
const { getDailyWealth } = require("../utils/bazi/daily-wealth");

router.use((req, res, next) => {
  console.log("正在接收一個跟運勢相關的 request");
  next();
});

//B-1 獲取指定星座運勢
router.post("/daily-info", async (req, res) => {
  let { id } = req.body;

  if (id == null || isNaN(id) || id < 1 || id > 12) {
    return res.status(404).send({
      status: false,
      message: "id 輸入錯誤！",
    });
  }

  try {
    const data = await Fortune.findOne({ elementID: id });

    if (data) {
      return res.status(200).send({
        status: true,
        message: "成功獲取指定星座運勢資料",
        data,
      });
    } else {
      return res.status(200).send({
        status: false,
        message: "查無指定星座運勢資料",
      });
    }
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
    });
  }
});

//B-2 今日財運（八字）
//  參數（JSON 或 form）：
//    birthday   國曆生日 YYYY-MM-DD（必填）
//    gender     "male" | "female"（選填；不影響這支 API 的任何結果）
//    birthHour  時辰代碼 0–12（沿用 aAibo：0 早子、1 丑 … 11 亥、12 晚子）；null 或不帶 = 不知道
//    date       台灣時間日期 YYYY-MM-DD（選填，預設今天；限今天前後 7 天）
//  不保存、不記錄生日與性別，只即時計算
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DATE_RANGE_DAYS = 7;

//台灣今天 YYYY-MM-DD
function taiwanToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(
    new Date()
  );
}

//YYYY-MM-DD → UTC 毫秒；日期不存在（例：2026-02-30）回 null
function parseDate(str) {
  if (!DATE_PATTERN.test(String(str))) return null;
  const [y, m, d] = str.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  return back.getUTCFullYear() === y &&
    back.getUTCMonth() === m - 1 &&
    back.getUTCDate() === d
    ? t
    : null;
}

router.post("/daily-wealth", (req, res) => {
  const { gender, birthday } = req.body;
  let { birthHour, date } = req.body;
  const fail = (message) => res.status(400).send({ status: false, message });

  if (gender != null && gender !== "" && gender !== "male" && gender !== "female") {
    return fail("gender 必須是 male 或 female，或不帶");
  }

  const today = taiwanToday();
  const birthTime = parseDate(birthday);
  if (birthTime == null || birthday < "1900-01-01" || birthday > today) {
    return fail("birthday 格式錯誤，請使用 YYYY-MM-DD");
  }

  if (birthHour === undefined || birthHour === null || birthHour === "" || birthHour === "null") {
    birthHour = null;
  } else {
    birthHour = Number(birthHour);
    if (!Number.isInteger(birthHour) || birthHour < 0 || birthHour > 12) {
      return fail("birthHour 必須是 0–12 的整數，或 null（不知道）");
    }
  }

  date = date || today;
  const dateTime = parseDate(date);
  const dayDiff =
    dateTime == null ? Infinity : Math.abs(dateTime - parseDate(today)) / 86400000;
  if (dayDiff > DATE_RANGE_DAYS) {
    return fail(`date 格式錯誤，或超出今天前後 ${DATE_RANGE_DAYS} 天`);
  }

  try {
    const data = getDailyWealth({
      birthday,
      birthHour,
      date,
      gender: gender || undefined,
    });
    return res.status(200).send({ status: true, message: "", data });
  } catch (e) {
    console.log("今日財運計算失敗：" + e.message);
    return res.status(500).send({ status: false, message: "Server Error" });
  }
});

router.post("/crawer-fortune", async (req, res) => {
  try {
    await Fortune.deleteMany();
    fortuneCrawer();
    return res.status(200).send({
      status: true,
      message: "已重新爬蟲並重置",
    });
  } catch (e) {
    return res.status(500).send({
      status: false,
      message: "Server Error",
    });
  }
});

module.exports = router;
