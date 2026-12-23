//—— 今日財運（八字為主）——
//  輸入：性別、國曆生日、時辰（aAibo 時辰代碼 0–12，null = 不知道）、日期（台灣時間）
//  輸出：星等、總評、財位、吉時、幸運數字、幸運色、財神悄悄話
//
//  依據：
//    財位       當日財神方位（黃曆，只看當日日干；同一天每個人相同）
//    星等       aAibo getDayFortune 的財運分數（日柱 × 個人命盤），換算 1–5 星
//    特殊日     aAibo getDaySpecial（得財日、財損日等），影響文案
//    吉時       黃道吉時 × 時辰五行是否為用神／喜神，取 07:00–23:00 之間最佳兩個
//    幸運數字   用神／喜神五行的河圖數，取 1–38（大樂透、威力彩、今彩539 都在範圍內）
//    幸運色     用神五行的色系
//  同一人同一天、資料不變 → 結果固定（不用亂數，所有變化都由輸入雜湊決定）
//  不存任何資料：生日只用來即時計算

const { Solar } = require("lunar-javascript");
const { getBaziPlate } = require("./bazi-calculator");
const { WU_XING_ATTR, timeSignMap } = require("./bazi-enum");
const { getDaySpecial, getDayFortune } = require("./day-fortune");
const copy = require("./wealth-copy");

//時辰未知時以午時（aAibo 午時代表時間 12:01）計算
const UNKNOWN_HOUR_SIGN = 6;

const ZODIAC = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇",
  午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};

//財神方位（八卦，lunar-javascript 回簡體）→ 八方位代碼
const GUA_TO_DIRECTION = {
  坎: "N", 艮: "NE", 震: "E", 巽: "SE",
  离: "S", 離: "S", 坤: "SW", 兑: "W", 兌: "W", 乾: "NW",
};

//河圖數：五行 → 尾數
const HE_TU_DIGITS = {
  水: [1, 6], 火: [2, 7], 木: [3, 8], 金: [4, 9], 土: [5, 0],
};
const LUCKY_NUMBER_MAX = 38;

const COLORS = {
  木: [
    { name: "翠綠色", hex: "#2E8B57" },
    { name: "青綠色", hex: "#3AA17E" },
    { name: "橄欖綠", hex: "#6B8E23" },
  ],
  火: [
    { name: "酒紅色", hex: "#7B1E3A" },
    { name: "朱紅色", hex: "#D9381E" },
    { name: "珊瑚紅", hex: "#F26B5B" },
  ],
  土: [
    { name: "土黃色", hex: "#C8A24A" },
    { name: "咖啡色", hex: "#8B5E3C" },
    { name: "米色", hex: "#E6D5B8" },
  ],
  金: [
    { name: "金色", hex: "#D4AF37" },
    { name: "銀白色", hex: "#C0C0C0" },
    { name: "象牙白", hex: "#F3EFE0" },
  ],
  水: [
    { name: "深藍色", hex: "#1F3A93" },
    { name: "湖水藍", hex: "#3B8EA5" },
    { name: "墨黑色", hex: "#2B2B2B" },
  ],
};

//吉時候選：辰時（07:00）到亥時（23:00），避開深夜
const DAYTIME_BRANCHES = ["辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

//固定雜湊（同輸入永遠同值）
function hash(str) {
  let h = 2166136261;
  for (const ch of str) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const pick = (arr, key) => arr[hash(key) % arr.length];

//財運分數（40–95）→ 星等
function toStars(score) {
  if (score >= 86) return 5;
  if (score >= 76) return 4;
  if (score >= 66) return 3;
  if (score >= 51) return 2;
  return 1;
}

function getLuckyHours(lunar, luckyElements, seed) {
  const seen = new Set();
  const candidates = lunar
    .getTimes()
    .filter((t) => {
      const zhi = t.getZhi();
      if (!DAYTIME_BRANCHES.includes(zhi) || seen.has(zhi)) return false;
      seen.add(zhi);
      return true;
    })
    .map((t) => {
      const zhi = t.getZhi();
      const element = WU_XING_ATTR[zhi]?.wuxing;
      let score = t.getTianShenLuck() === "吉" ? 1 : 0;
      if (element === luckyElements.useful) score += 2;
      else if (luckyElements.like.includes(element)) score += 1;
      else if (luckyElements.nonLike.includes(element)) score -= 1;
      return {
        start: t.getMinHm().slice(0, 2) + ":00",
        end: String((Number(t.getMinHm().slice(0, 2)) + 2) % 24).padStart(2, "0") + ":00",
        score,
        tie: hash(`${seed}|${zhi}`),
      };
    })
    .sort((a, b) => b.score - a.score || a.tie - b.tie);

  return candidates
    .slice(0, 2)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(({ start, end }) => ({ start, end }));
}

function getLuckyNumbers(luckyElements, seed) {
  const elements = [luckyElements.useful, luckyElements.like[0] || luckyElements.useful];
  const numbers = [];
  elements.forEach((element, i) => {
    const digits = HE_TU_DIGITS[element];
    const pool = [];
    for (let n = 1; n <= LUCKY_NUMBER_MAX; n++) {
      if (digits.includes(n % 10) && !numbers.includes(n)) pool.push(n);
    }
    numbers.push(pick(pool, `${seed}|number|${i}`));
  });
  return numbers.sort((a, b) => a - b);
}

/**
 * @param {object} input
 * @param {"male"|"female"} input.gender
 * @param {string} input.birthday  YYYY-MM-DD（國曆）
 * @param {number|null} input.birthHour  aAibo 時辰代碼 0–12；null = 不知道
 * @param {string} input.date  YYYY-MM-DD（台灣時間）
 */
function getDailyWealth({ gender, birthday, birthHour, date }) {
  const hourAssumed = birthHour == null;
  const sign = hourAssumed ? UNKNOWN_HOUR_SIGN : birthHour;
  const [hour, minute] = timeSignMap
    .find((t) => t.sign === sign)
    .clockTime.split(":")
    .map(Number);
  const [by, bm, bd] = birthday.split("-").map(Number);
  const genderCode = gender === "male" ? "1" : "0";

  const plate = getBaziPlate(by, bm, bd, hour, minute, genderCode);

  const [y, m, d] = date.split("-").map(Number);
  const lunar = Solar.fromYmd(y, m, d).getLunar();
  const dayGanZhi = lunar.getDayInGanZhiExact();

  const wealthScore = getDayFortune(dayGanZhi, plate).wealth;
  const score = toStars(wealthScore);
  const specialNames = getDaySpecial(dayGanZhi, plate).specialDays.map(
    (s) => s.specialDay
  );

  //文案與幸運物的變化來源：日期 + 個人資料（不含亂數）
  const seed = `${date}|${birthday}|${sign}|${genderCode}`;

  //總評：得財日／財損日優先，否則依星等
  const summarySpecial = ["得財日", "財損日"].find((s) => specialNames.includes(s));
  const summary = summarySpecial
    ? pick(copy.SUMMARY_BY_SPECIAL[summarySpecial], `${seed}|summary`)
    : pick(copy.SUMMARY_BY_SCORE[score], `${seed}|summary`);

  const luckyHours = getLuckyHours(lunar, plate.luckyElements, seed);
  const luckyNumbers = getLuckyNumbers(plate.luckyElements, seed);
  const luckyColor = pick(COLORS[plate.luckyElements.useful], `${seed}|color`);

  //悄悄話：有特殊日就用特殊日的句子
  const whisperSpecial = specialNames.find((s) => copy.WHISPER_BY_SPECIAL[s]);
  const whisperPool = whisperSpecial
    ? copy.WHISPER_BY_SPECIAL[whisperSpecial]
    : copy.WHISPER_GENERAL;
  const whisper = pick(whisperPool, `${seed}|whisper`).replace(
    "{period}",
    copy.periodOf(luckyHours[0]?.start || "15:00")
  );

  return {
    date,
    zodiac: ZODIAC[plate.yearColumn.zhi],
    dayMaster: plate.dayMaster + WU_XING_ATTR[plate.dayMaster].wuxing,
    hourAssumed,
    score,
    summary,
    wealthDirection: GUA_TO_DIRECTION[lunar.getDayPositionCai()],
    luckyHours,
    luckyNumbers,
    luckyColor,
    whisper,
  };
}

module.exports = { getDailyWealth, toStars, UNKNOWN_HOUR_SIGN };
