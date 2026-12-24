const Newest = require("../models").newest;
const Record = require("../models").record;
const axios = require("axios");
const cheerio = require("cheerio");
const cloudmsg = require("../utils/cloudmsg-util");
const { normalizeDate } = require("./record-crawer");

//爬取最新開獎資料並與最近一筆歷史資料比對
//開獎資訊網址
const drawUrls = [
  //大樂透開獎專區
  "https://www.pilio.idv.tw/main_ltobig.asp",
  //威力彩開獎專區
  "https://www.pilio.idv.tw/main_lto.asp",
  //539 開獎專區
  "https://www.pilio.idv.tw/main_lto539.asp",
  //三四星彩 開獎專區
  "https://www.pilio.idv.tw/main_lto34.asp",
];

//傳入彩券類型
//0：大樂透 1:威力彩 2:今彩539 3:三合彩 4:四合彩 5:三星彩 6:四星彩
//  資料庫連線由呼叫端負責（排程腳本或 server.js）
//  等所有彩種都處理完（含寫入與推播）才 resolve；單一彩種失敗不影響其他彩種
const analysis = async () => {
  const jobs = [
    ["大樂透", () => getBigAndPowerInfo(drawUrls[0], 0)],
    ["威力彩", () => getBigAndPowerInfo(drawUrls[1], 1)],
    ["今彩539", () => get539Info(drawUrls[2], 2)],
    ["三星彩", () => getStarInfo(drawUrls[3], 5)],
    ["四星彩", () => getStarInfo(drawUrls[3], 6)],
  ];
  const results = await Promise.allSettled(jobs.map(([, run]) => run()));
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      console.log(
        `最新開獎：${jobs[i][0]}抓取失敗：${r.reason?.message || r.reason}`,
      );
    }
  });
};

//取得累計金額(大樂透/威力彩)
async function getBigAndPowerInfo(url, type) {
  let targetHTML = await axios.get(url);
  let $ = cheerio.load(targetHTML.data);

  //累積彩金
  const prizeAmount = $("span.title")
    .eq(1)
    .text()
    .match(/(\d+(\.\d+)?)/)[0];

  //開獎日期
  const date = $("span.title")
    .eq(2)
    .text()
    .match(/(\d{4}\/\d{1,2}\/\d{1,2})/)[0];

  //開獎號碼
  const number = $("div.outer-ball div.inner-ball")
    .slice(0, 7)
    .map((i, el) => $(el).text().trim())
    .get()
    .join(",");

  //開獎特別號
  const specialNumber = $("div.outer-ball2b div.inner-ball").text().trim();

  await upsertLotteryInfo({
    type,
    prizeAmount,
    date,
    number,
    specialNumber,
  });
}

async function get539Info(url, type) {
  let targetHTML = await axios.get(url);
  let $ = cheerio.load(targetHTML.data);

  //開獎日期
  const date = $("span.title")
    .eq(1)
    .text()
    .match(/(\d{4}\/\d{1,2}\/\d{1,2})/)[0];

  //開獎號碼
  const number = $("div.outer-ball div.inner-ball")
    .slice(0, 5)
    .map((i, el) => $(el).text().trim())
    .get()
    .join(",");

  await upsertLotteryInfo({
    type,
    prizeAmount: "",
    date,
    number,
    specialNumber: "",
  });
}

async function getStarInfo(url, type) {
  let targetHTML = await axios.get(url);
  let $ = cheerio.load(targetHTML.data);

  //開獎日期
  const date = $("span.title")
    .eq(1)
    .text()
    .match(/(\d{4}\/\d{1,2}\/\d{1,2})/)[0];

  //開獎號碼
  let number = "";

  if (type == "5") {
    //三星彩
    number = $("div.outer-ball div.inner-ball")
      .slice(0, 3)
      .map((i, el) => $(el).text().trim())
      .get()
      .join(",");
  } else {
    //四星彩
    number = $("div.outer-ball2b div.inner-ball")
      .slice(0, 4)
      .map((i, el) => $(el).text().trim())
      .get()
      .join(",");
  }

  await upsertLotteryInfo({
    type,
    prizeAmount: "",
    date,
    number,
    specialNumber: "",
  });
}

const upsertLotteryInfo = async (data) => {
  let { type, prizeAmount, date, number, specialNumber } = data;
  //統一成 YYYY/MM/DD，和歷史紀錄的格式一致
  date = normalizeDate(date);

  //比對資料庫第一筆資料與目前開獎資料的年份
  const recordData = await Record.findOne({ type }).sort({ issue: -1 });

  //紀錄年份
  const recordYear = Number(recordData.date.match(/^(\d{4})/)[0]);
  //開獎年份
  const nowYear = Number(date.match(/^(\d{4})/)[0]);

  if (nowYear > recordYear) {
    //如果是跨年年份，就一定是新資料，將現年推算第一期期數
    //  官方期號為 9 碼：民國年 3 碼 + 流水號 6 碼（例：116000001）
    console.log("已經跨年了");
    const issue = String((nowYear - 1911) * 1000000 + 1);
    //將資料灌入 Newest Model
    await updateNewestAndRecord({
      type,
      issue,
      date,
      number,
      specialNumber,
      prizeAmount,
    });
  } else if (nowYear == recordYear) {
    console.log("目前是今年");
    //先比對開獎資訊與料庫紀錄的日期，如果一樣就是同一筆紀錄
    const compareDate =
      new Date(date).getTime() === new Date(recordData.date).getTime();

    if (!compareDate) {
      //如果年份相同，但日期不同 =>  將紀錄的期數 +1 給最新開獎作為期數
      const issue = String(Number(recordData.issue) + 1);
      //將資料灌入 Newest Model
      await updateNewestAndRecord({
        type,
        issue,
        date,
        number,
        specialNumber,
        prizeAmount,
      });
    } else {
      console.log("該開獎資料與資料庫紀錄一樣");
    }
  }
};

const updateNewestAndRecord = async (data) => {
  let { type } = data;
  try {
    const newestResult = await Newest.findOneAndUpdate({ type }, data, {
      upsert: true, // 如果找不到就新增
      new: true, // 返回更新後的文件
      setDefaultsOnInsert: true, // 插入時應用預設值
    });

    //歷史紀錄只增不減；以 { type, date } upsert 防止重複
    await Record.findOneAndUpdate(
      { type, date: data.date },
      { $set: data },
      { upsert: true, setDefaultsOnInsert: true },
    );

    //依彩種推播（舊版 newest 訂閱者也會收到，且每支手機只收一次）
    await cloudmsg.sendDrawNotification(data);
  } catch (e) {
    console.log("新增或更新樂透資料錯誤！" + e);
  }
};

module.exports = analysis;
