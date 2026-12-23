const Record = require("../models").record;
const axios = require("axios");
const cheerio = require("cheerio");

//歷史開獎紀錄爬蟲（auzonet 年度頁）
//  每個彩種每年一頁、整年完整期數；大樂透 / 威力彩 / 今彩539 另含各獎項中獎注數與每注獎金
//  以 { type, date } upsert：重跑不會重複，也會修正排程推算錯的期號
//  資料只增不減，不再刪除舊資料

const YEAR_PAGES = {
  0: (y) => `https://lotto.auzonet.com/biglotto/list_${y}_all.html`,
  1: (y) => `https://lotto.auzonet.com/power/list_${y}_all.html`,
  2: (y) => `https://lotto.auzonet.com/daily539/list_${y}_all.html`,
  5: (y) => `https://lotto.auzonet.com/lotto_historylist_three-star_${y}.html`,
  6: (y) => `https://lotto.auzonet.com/lotto_historylist_four-star_${y}.html`,
};

const ALL_TYPES = [0, 1, 2, 5, 6];

//「2026-1-5」「2026/1/5」→「2026/01/05」
function normalizeDate(str) {
  const m = String(str || "").match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!m) return "";
  return `${m[1]}/${m[2].padStart(2, "0")}/${m[3].padStart(2, "0")}`;
}

//「$1,540,318」→ 1540318
function toInt(str) {
  const n = Number(String(str || "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

//解析各獎項表格：[{ name, winners, amount }]
function parsePrizes($, awardsTable) {
  const rows = $(awardsTable).find("tr");
  if (rows.length < 3) return [];

  const cells = (i) =>
    rows
      .eq(i)
      .find("td")
      .slice(1)
      .map((_, td) => $(td).text().trim())
      .get();

  const names = cells(0);
  const winners = cells(1);
  const amounts = cells(2);

  return names.map((name, i) => ({
    name,
    winners: toInt(winners[i]),
    amount: toInt(amounts[i]),
  }));
}

//大樂透 / 威力彩 / 今彩539
function parseLottoPage(html, type) {
  const $ = cheerio.load(html);
  const draws = [];

  $("table.history_view_table").each((_, table) => {
    const mainRow = $(table).find("> tbody > tr").eq(1);
    const tds = mainRow.find("> td");

    const issue = tds.eq(0).find("span").first().text().trim();
    const date = normalizeDate(tds.eq(0).text());

    const number = tds
      .eq(1)
      .find("li.ball_blue a")
      .map((_, a) => $(a).text().trim())
      .get()
      .join(",");

    //只有大樂透 / 威力彩有特別號；539 的第三欄是銷售總額
    const specialNumber = type === 2 ? "" : tds.eq(2).text().trim();

    const prizes = parsePrizes($, $(table).find("table.history_awards").first());

    if (issue && date && number) {
      draws.push({ type, issue, date, number, specialNumber, prizes });
    }
  });

  return draws;
}

//三星彩 / 四星彩（頁面沒有獎金表，固定獎額由 app 處理）
function parseStarPage(html, type) {
  const $ = cheerio.load(html);
  const draws = [];

  $("tr.history_view_star").each((_, row) => {
    const tds = $(row).find("td");
    const issue = tds.eq(0).text().trim();
    const date = normalizeDate(tds.eq(2).find("em").text());
    const number = tds
      .eq(1)
      .find("span")
      .map((_, s) => $(s).text().trim())
      .get()
      .join(",");

    if (issue && date && number) {
      draws.push({ type, issue, date, number, specialNumber: "" });
    }
  });

  return draws;
}

//抓取並解析指定彩種、指定年份的所有期數
async function fetchYear(type, year) {
  const url = YEAR_PAGES[type](year);
  const response = await axios.get(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    timeout: 30000,
  });
  return type === 5 || type === 6
    ? parseStarPage(response.data, type)
    : parseLottoPage(response.data, type);
}

//寫入資料庫：以 { type, date } upsert
//  不覆寫 prizeAmount（累積頭獎金額由最新開獎爬蟲寫入，年度頁沒有這個值）
async function upsertDraws(draws) {
  if (draws.length === 0) return { upserted: 0, modified: 0 };

  const ops = draws.map((d) => {
    const set = {
      type: d.type,
      issue: d.issue,
      date: d.date,
      number: d.number,
      specialNumber: d.specialNumber,
    };
    //年度頁沒有獎金表的期數（或尚未公布）不要把既有的獎金洗掉
    if (d.prizes && d.prizes.length > 0) set.prizes = d.prizes;

    return {
      updateOne: {
        filter: { type: d.type, date: d.date },
        update: { $set: set, $setOnInsert: { updateTime: Date.now() } },
        upsert: true,
      },
    };
  });

  const result = await Record.bulkWrite(ops, { ordered: false });
  return { upserted: result.upsertedCount, modified: result.modifiedCount };
}

//同步指定年份（預設全部彩種）
async function syncYear(year, types = ALL_TYPES) {
  const summary = {};
  for (const type of types) {
    try {
      const draws = await fetchYear(type, year);
      const result = await upsertDraws(draws);
      summary[type] = { fetched: draws.length, ...result };
    } catch (e) {
      console.log(`歷史紀錄同步失敗 type=${type} year=${year}：${e.message}`);
      summary[type] = { error: e.message };
    }
  }
  console.log(`歷史紀錄同步 ${year}：`, JSON.stringify(summary));
  return summary;
}

//台灣時間的年份
function getTaiwanYear() {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      year: "numeric",
    }).format(new Date())
  );
}

//同步今年（排程用：補上當晚開獎的各獎項獎金，並校正期號）
const syncCurrentYear = () => syncYear(getTaiwanYear());

module.exports = syncCurrentYear;
module.exports.syncYear = syncYear;
module.exports.fetchYear = fetchYear;
module.exports.upsertDraws = upsertDraws;
module.exports.normalizeDate = normalizeDate;
module.exports.getTaiwanYear = getTaiwanYear;
module.exports.ALL_TYPES = ALL_TYPES;
