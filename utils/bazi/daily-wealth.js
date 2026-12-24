//—— 今日財運（八字為主）——
//  輸入：國曆生日（必填）、時辰（aAibo 時辰代碼 0–12，null = 不知道）、日期（台灣時間）
//        性別為選填：這支 API 的所有欄位都不受性別影響（性別只影響大運與愛情運）
//  輸出：星等、總評、財位、吉時、幸運數字、幸運色與理由、財神悄悄話
//
//  依據：
//    財位       流日九星「八白財星」所在方位（每天換、八方位輪流；同一天每個人相同）
//               八白入中宮（約每 9 天一次）沒有方向 → 改用當日財神方位（黃曆，依日干）
//    星等       aAibo getDayFortune 的財運分數（日柱 × 個人命盤），換算 1–5 星
//    特殊日     aAibo getDaySpecial（得財日、財損日等），影響文案
//    吉時       當日黃道吉時 × 時辰五行是否為用神／喜神，取 07:00–23:00 之間最佳兩個
//    今日用色   當天天干五行 × 個人用神喜神 → 選一個今天最需要的五行（見 pickTodayElement）
//    幸運色     今日用色五行的色系
//    幸運數字   今日用色五行、另一個喜用神五行的河圖數尾數，取 1–38
//    財神號碼   三種彩種各一組完整號碼：先放幸運數字，再從喜用神河圖尾數的號碼補滿
//  同一人同一天、資料不變 → 結果固定。挑選同類選項（同色系的深淺、同尾數的十位數、
//  模板句子）只用「生日 + 日期」雜湊，改性別或時辰不會讓這些隨意變動。
//  不存任何資料：生日只用來即時計算

const { Solar } = require("lunar-javascript");
const { getBaziPlate } = require("./bazi-calculator");
const { WU_XING_ATTR, WU_XING_ORDER, timeSignMap } = require("./bazi-enum");
const { getDaySpecial, getDayFortune } = require("./day-fortune");
const copy = require("./wealth-copy");

//時辰未知時以午時（aAibo 午時代表時間 12:01）計算
const UNKNOWN_HOUR_SIGN = 6;
//不影響任何輸出；getBaziPlate 需要一個值
const DEFAULT_GENDER_CODE = "1";

const ZODIAC = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇",
  午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};

//洛書順飛：中宮之後依序 西北、正西、東北、正南、正北、西南、正東、東南
//  中宮星為 c 時，第 k 步的宮位是 (c + k) 號星；八白在第 (8 - c) mod 9 步
const LUO_SHU_PATH = [null, "NW", "W", "NE", "S", "N", "SW", "E", "SE"];
const CHINESE_DIGITS = "一二三四五六七八九";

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

//五行生剋
const idx = (el) => WU_XING_ORDER.indexOf(el);
const produces = (a, b) => (idx(a) + 1) % 5 === idx(b); //a 生 b
const controls = (a, b) => (idx(a) + 2) % 5 === idx(b); //a 剋 b

//今日財位：八白財星方位；入中宮時改用財神方位
//  basis："eight_white"（八白財星）｜"wealth_god"（財神方位，八白入中宮的日子）
function getWealthDirection(lunar) {
  const center = CHINESE_DIGITS.indexOf(lunar.getDayNineStar().getNumber()) + 1;
  const direction = LUO_SHU_PATH[(8 - center + 9) % 9];
  if (direction) return { direction, basis: "eight_white" };
  return {
    direction: GUA_TO_DIRECTION[lunar.getDayPositionCai()],
    basis: "wealth_god",
  };
}

//財運分數（40–95）→ 星等
function toStars(score) {
  if (score >= 86) return 5;
  if (score >= 76) return 4;
  if (score >= 66) return 3;
  if (score >= 51) return 2;
  return 1;
}

/**
 * 今天最需要的五行
 *   當天五行是喜用神（用神或喜神）→ boost：順勢用它
 *   當天五行是忌神 → balance：優先用「剋它」的喜用神，其次用「被它生（洩它）」的喜用神，都沒有就用用神
 *   其他 → support：用用神
 * @returns {{ element:string, mode:"boost"|"balance"|"support", dayElement:string }}
 */
function pickTodayElement(dayElement, luckyElements) {
  const favorable = [luckyElements.useful, ...luckyElements.like];

  if (favorable.includes(dayElement)) {
    return { element: dayElement, mode: "boost", dayElement };
  }
  if (luckyElements.nonLike.includes(dayElement)) {
    const controller = favorable.find((el) => controls(el, dayElement));
    const drainer = favorable.find((el) => produces(dayElement, el));
    return {
      element: controller || drainer || luckyElements.useful,
      mode: "balance",
      dayElement,
    };
  }
  return { element: luckyElements.useful, mode: "support", dayElement };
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
      const startHour = Number(t.getMinHm().slice(0, 2));
      return {
        start: String(startHour).padStart(2, "0") + ":00",
        end: String((startHour + 2) % 24).padStart(2, "0") + ":00",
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

//第一個數字用今日用色五行，第二個用另一個喜用神五行（沒有就同一個五行）
function getLuckyNumbers(todayElement, luckyElements, seed) {
  const other =
    [luckyElements.useful, ...luckyElements.like].find((el) => el !== todayElement) ||
    todayElement;
  const numbers = [];
  [todayElement, other].forEach((element, i) => {
    const digits = HE_TU_DIGITS[element];
    const pool = [];
    for (let n = 1; n <= LUCKY_NUMBER_MAX; n++) {
      if (digits.includes(n % 10) && !numbers.includes(n)) pool.push(n);
    }
    numbers.push(pick(pool, `${seed}|number|${i}`));
  });
  return numbers.sort((a, b) => a - b);
}

//財神給的號碼：大樂透、威力彩、今彩539 各一組完整號碼（app「帶入財神給的號碼」用）
//  先放入今日幸運數字，不足的從喜用神五行的河圖尾數號碼補，再不足才用全部號碼
//  威力彩第二區（1–8）取今日用色五行的河圖數
const PICK_RULES = [
  { type: 0, pick: 6, max: 49 },
  { type: 1, pick: 6, max: 38, secondMax: 8 },
  { type: 2, pick: 5, max: 39 },
];

function getLuckyPicks(todayElement, luckyElements, luckyNumbers, seed) {
  const favorable = [todayElement, luckyElements.useful, ...luckyElements.like];
  const digits = new Set(favorable.flatMap((el) => HE_TU_DIGITS[el]));

  return PICK_RULES.map(({ type, pick: count, max, secondMax }) => {
    const numbers = luckyNumbers.filter((n) => n <= max);
    const fill = (pool) => {
      pool = pool.filter((n) => !numbers.includes(n));
      //依雜湊值排序，同一人同一天順序固定
      pool.sort(
        (a, b) => hash(`${seed}|pick|${type}|${a}`) - hash(`${seed}|pick|${type}|${b}`)
      );
      while (numbers.length < count && pool.length) numbers.push(pool.shift());
    };
    const all = Array.from({ length: max }, (_, i) => i + 1);
    fill(all.filter((n) => digits.has(n % 10)));
    fill(all);

    const result = { type, numbers: numbers.sort((a, b) => a - b) };
    if (secondMax) {
      const pool = HE_TU_DIGITS[todayElement].filter((n) => n >= 1 && n <= secondMax);
      result.secondNumber = pool.length
        ? pick(pool, `${seed}|second`)
        : (hash(`${seed}|second`) % secondMax) + 1;
    }
    return result;
  });
}

/**
 * @param {object} input
 * @param {string} input.birthday  YYYY-MM-DD（國曆）
 * @param {number|null} input.birthHour  aAibo 時辰代碼 0–12；null = 不知道
 * @param {string} input.date  YYYY-MM-DD（台灣時間）
 * @param {"male"|"female"} [input.gender]  選填，不影響結果
 */
function getDailyWealth({ birthday, birthHour, date, gender }) {
  const hourAssumed = birthHour == null;
  const sign = hourAssumed ? UNKNOWN_HOUR_SIGN : birthHour;
  const [hour, minute] = timeSignMap
    .find((t) => t.sign === sign)
    .clockTime.split(":")
    .map(Number);
  const [by, bm, bd] = birthday.split("-").map(Number);
  const genderCode =
    gender === "male" ? "1" : gender === "female" ? "0" : DEFAULT_GENDER_CODE;

  const plate = getBaziPlate(by, bm, bd, hour, minute, genderCode);
  const { luckyElements } = plate;

  const [y, m, d] = date.split("-").map(Number);
  const lunar = Solar.fromYmd(y, m, d).getLunar();
  const dayGanZhi = lunar.getDayInGanZhiExact();
  const dayElement = WU_XING_ATTR[dayGanZhi.charAt(0)].wuxing;

  const wealthScore = getDayFortune(dayGanZhi, plate).wealth;
  const score = toStars(wealthScore);
  const specialNames = getDaySpecial(dayGanZhi, plate).specialDays.map(
    (s) => s.specialDay
  );

  //同類選項的挑選只依「生日 + 日期」
  const seed = `${date}|${birthday}`;

  //總評：得財日／財損日優先，否則依星等
  const summarySpecial = ["得財日", "財損日"].find((s) => specialNames.includes(s));
  const summary = summarySpecial
    ? pick(copy.SUMMARY_BY_SPECIAL[summarySpecial], `${seed}|summary`)
    : pick(copy.SUMMARY_BY_SCORE[score], `${seed}|summary`);

  const today = pickTodayElement(dayElement, luckyElements);
  const luckyColor = pick(COLORS[today.element], `${seed}|color`);
  const luckyNumbers = getLuckyNumbers(today.element, luckyElements, seed);
  const luckyPicks = getLuckyPicks(today.element, luckyElements, luckyNumbers, seed);
  const luckyReason = pick(copy.REASON[today.mode], `${seed}|reason`)
    .replace("{day}", today.dayElement)
    .replace("{el}", today.element)
    .replace("{color}", luckyColor.name);

  const luckyHours = getLuckyHours(lunar, luckyElements, seed);
  const wealth = getWealthDirection(lunar);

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
    wealthDirection: wealth.direction,
    wealthDirectionBasis: wealth.basis,
    luckyHours,
    luckyNumbers,
    luckyPicks,
    luckyColor,
    luckyReason,
    whisper,
  };
}

module.exports = {
  getDailyWealth,
  getWealthDirection,
  pickTodayElement,
  toStars,
  UNKNOWN_HOUR_SIGN,
};
