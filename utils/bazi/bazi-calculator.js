//—— 複製自 aAibo（YuanChen）utils/bazi-calculator.js @ 2782ef0，請勿在此修改演算法；要改時兩邊同步 ——
const { Solar, Lunar } = require("lunar-javascript");
const { Converter } = require("opencc-js");
const {
  GAN_LIST,
  ZHI_LIST,
  WU_XING_ORDER,
  WU_XING_ATTR,
  SHEN_QIANG_TABLE,
  TIAN_GAN_HE_PAIRS,
  DI_ZHI_RELATIONS,
  SAN_HE_BUREAUS,
  DI_ZHI_XING_PAIRS,
  SELF_PUNISHMENT_ZHIS,
} = require("./bazi-enum");

//簡轉繁 converter
const converter = Converter({ from: "cn", to: "tw" });

//===========================================================================
// 文字格式化
//===========================================================================

//轉換成繁體中文
function toTraditional(text) {
  return converter(text);
}

const toTraditionalArray = (srcArray) =>
  srcArray.map((item) => toTraditional(item));

//===========================================================================
// 五行 / 干支 / 十神 計算
//===========================================================================

/**
 * 輸入天干或地支，回傳其對應的五行
 * @param {string} ganZhi - 天干或地支 (如: "甲", "子")
 * @returns {string} 五行 (木, 火, 土, 金, 水) 或 "未知"
 */
function getGanZhiElement(ganZhi) {
  return WU_XING_ATTR[ganZhi]?.wuxing || "未知";
}

/**
 * 推導十神（依日主對 target 的五行/陰陽關係）
 * @param {string} dayMaster - 日主干支 (如: "己")
 * @param {string} target - 目標干支 (如: "甲")
 * @returns {string} 十神名稱 (如: "正官")，無法解析時回 ""
 */
function getShenZhiWithDayMaster(dayMaster, target) {
  const dm = WU_XING_ATTR[dayMaster];
  const tg = WU_XING_ATTR[target];
  if (!dm || !tg) return "";

  const dmIdx = WU_XING_ORDER.indexOf(dm.wuxing);
  const tgIdx = WU_XING_ORDER.indexOf(tg.wuxing);
  const diff = (tgIdx - dmIdx + 5) % 5;
  const isSamePolar = dm.polar === tg.polar;

  const table = {
    0: isSamePolar ? "比肩" : "劫財", //同我
    1: isSamePolar ? "食神" : "傷官", //我生
    2: isSamePolar ? "偏財" : "正財", //我剋
    3: isSamePolar ? "七殺" : "正官", //剋我
    4: isSamePolar ? "偏印" : "正印", //生我
  };
  return table[diff];
}

/**
 * 將十神全名轉換為指定的簡稱
 */
function formatSimpleShenZhi(shenZhi) {
  const map = {
    比肩: "比",
    劫財: "劫",
    正印: "印",
    偏印: "P",
    食神: "食",
    傷官: "傷",
    正官: "官",
    七殺: "殺",
    正財: "財",
    偏財: "才",
  };
  return map[shenZhi] || "";
}

/**
 * 根據身強身弱與日主，判斷喜忌用神
 * @param {string} strength - "身強" 或 "身弱"
 * @param {string} dayMasterWuXing - 日主的五行 (木, 火, 土, 金, 水)
 * @returns {Object|null} { useful, like[], nonLike[] }，dayMasterWuXing 不在五行內回 null
 */
function getLuckyElements(strength, dayMasterWuXing) {
  const idx = WU_XING_ORDER.indexOf(dayMasterWuXing);
  if (idx === -1) return null;

  const rel = {
    self: WU_XING_ORDER[idx],
    produce: WU_XING_ORDER[(idx + 1) % 5], //我生
    control: WU_XING_ORDER[(idx + 2) % 5], //我剋
    controlledBy: WU_XING_ORDER[(idx + 3) % 5], //剋我
    producedBy: WU_XING_ORDER[(idx + 4) % 5], //生我
  };

  if (strength === "身弱") {
    //身弱：用神=生我(印)，喜神=同我(比)
    return {
      useful: rel.producedBy,
      like: [rel.self],
      nonLike: [rel.produce, rel.control, rel.controlledBy],
    };
  }
  //身強：用神=我生(食傷)，喜神=我剋(財) & 剋我(官)
  return {
    useful: rel.produce,
    like: [rel.control, rel.controlledBy],
    nonLike: [rel.producedBy, rel.self],
  };
}

//分析五行元素佔比
function countWuXing(eightChar) {
  const summary =
    eightChar.getYearWuXing() +
    eightChar.getMonthWuXing() +
    eightChar.getDayWuXing() +
    eightChar.getTimeWuXing();

  //五行中→英 key 對應（baziPlate.elements 用英文 key，前端有依賴）
  const keyMap = {
    木: "wood",
    火: "fire",
    土: "earth",
    金: "metal",
    水: "water",
  };

  const result = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const char of summary) {
    const engKey = keyMap[char];
    if (engKey) result[engKey]++;
  }
  return result;
}

//統計 庫馬花 三星
function countKuMaHua(eightChar) {
  const KU_LIST = ["辰", "未", "戌", "丑"]; //庫（墓庫）
  const MA_LIST = ["寅", "巳", "申", "亥"]; //馬（驛馬）
  const FL_LIST = ["子", "午", "卯", "酉"]; //花（桃花）

  const earthBranches = [
    eightChar.getYearZhi(),
    eightChar.getMonthZhi(),
    eightChar.getDayZhi(),
    eightChar.getTimeZhi(),
  ];

  const count = { ku: 0, ma: 0, fl: 0 };
  for (const zhi of earthBranches) {
    if (KU_LIST.includes(zhi)) count.ku++;
    if (MA_LIST.includes(zhi)) count.ma++;
    if (FL_LIST.includes(zhi)) count.fl++;
  }
  return count;
}

//分析 身強/身弱
function anaPhysique(eightChar) {
  const table = SHEN_QIANG_TABLE[eightChar.getDayGan()];
  return "身" + table[eightChar.getMonthZhi()];
}

//分析個人命卦吉數
function anaHexagram(year, gender) {
  const twYear = year - 1911;

  //計算數根（持續相加直到個位數）
  let digitSum = twYear;
  while (digitSum > 9) {
    digitSum = digitSum
      .toString()
      .split("")
      .map(Number)
      .reduce((sum, digit) => sum + digit, 0);
  }

  //原始命卦數計算
  let hexagramNum = gender === "1" ? 8 - digitSum : digitSum - 2;
  if (hexagramNum <= 0) hexagramNum += 9;
  //特例：5 依性別調整
  if (hexagramNum === 5) hexagramNum = gender === "1" ? 2 : 8;

  const hexagramMap = {
    1: "坎卦",
    2: "坤卦",
    3: "震卦",
    4: "巽卦",
    6: "乾卦",
    7: "兌卦",
    8: "艮卦",
    9: "離卦",
  };
  const eastGroup = [1, 3, 4, 9];
  const direction = eastGroup.includes(hexagramNum) ? "東四命" : "西四命";

  return { direction, hexagramName: hexagramMap[hexagramNum] || "未知" };
}

//===========================================================================
// 立春 / 年份
//===========================================================================

/**
 * 取得指定西元年的年柱干支
 * 西元 4 年為甲子起點；+400/+480 是 10/12 的大倍數，避免年份小於 4 時出現負索引
 */
function getYearGanZhi(year) {
  return [GAN_LIST[(year - 4 + 400) % 10], ZHI_LIST[(year - 4 + 480) % 12]];
}

/**
 * 根據「立春」判斷八字對應的西元年
 * 立春前出生的，年柱算前一年
 */
function getBaziYearByLiChun(year, month, day, hour, minute) {
  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  //立春可能出現在 2 月 3、4 或 5 日
  const liChun = solar.getLunar().getJieQiTable()["立春"];
  //儒略日（含時間的連續數值）做精確比較
  return solar.getJulianDay() < liChun.getJulianDay() ? year - 1 : year;
}

//取得指定年份的立春日期與對應干支年
function getLiChunInfo(year) {
  const solar = Solar.fromYmd(year, 1, 1);
  const liChun = solar.getLunar().getJieQiTable()["立春"];

  const y = liChun.getYear();
  const m = String(liChun.getMonth()).padStart(2, "0");
  const d = String(liChun.getDay()).padStart(2, "0");

  const [gan, zhi] = getYearGanZhi(year);
  return { date: `${y}/${m}/${d}`, ganZhi: `${gan}${zhi}年` };
}

/**
 * 格式化輸出國曆與農曆生日
 * @param {Solar} solar - 國曆物件
 */
function displayBirthdays(solar) {
  const lunar = solar.getLunar();

  //國曆： 1993/01/28 12:01 午時
  const solarStr = `${solar.getYear()}/${String(solar.getMonth()).padStart(2, "0")}/${String(solar.getDay()).padStart(2, "0")} ${String(solar.getHour()).padStart(2, "0")}:${String(solar.getMinute()).padStart(2, "0")} ${lunar.getTimeZhi()}時`;

  //農曆民國年（補 0 至 3 位）
  const rocYear = (lunar.getYear() - 1911).toString().padStart(3, "0");
  const rawMonth = lunar.getMonth();
  const isLeap = rawMonth < 0; //負數表示閏月
  const monthStr = String(Math.abs(rawMonth)).padStart(2, "0");
  const leapTag = isLeap ? " 閏" : "";

  const lunarStr = `${rocYear}/${monthStr}/${String(lunar.getDay()).padStart(2, "0")}${leapTag} ${String(solar.getHour()).padStart(2, "0")}:${String(solar.getMinute()).padStart(2, "0")} ${lunar.getTimeZhi()}時`;

  return { solarStr, lunarStr };
}

//===========================================================================
// 大運 / 年表
//===========================================================================

/**
 * 獲取用戶大運表
 * @param {Object} eightChar - lunar-javascript 的 EightChar 物件
 * @param {string|number} gender - 1: 男, 0: 女（接受 string 或 number）
 */
function getDaYunList(eightChar, gender) {
  const daYunList = [];
  const yun = eightChar.getYun(Number(gender));
  const daYunArr = yun.getDaYun();
  const dayMaster = eightChar.getDayGan();

  for (let i = 0; i < daYunArr.length; i++) {
    const daYun = daYunArr[i];
    //完整十神名（如「比肩」「偏印」）；空干支（起運前）則為空字串
    const ganZhi = daYun.getGanZhi();
    const ganTenGod = ganZhi
      ? getShenZhiWithDayMaster(dayMaster, ganZhi[0])
      : "";
    const zhiTenGod = ganZhi
      ? getShenZhiWithDayMaster(dayMaster, ganZhi[1])
      : "";

    daYunList.push({
      year: daYun.getStartYear(),
      startAge: daYun.getStartAge(),
      ganZhi,
      //既有：縮寫顯示用（個人命盤頁的大運表）
      shenZhi: formatSimpleShenZhi(ganTenGod) + formatSimpleShenZhi(zhiTenGod),
      shiShenGan: ganTenGod, //完整天干十神（大運上半 / 前五年主導）
      shiShenZhi: zhiTenGod, //完整地支十神（大運下半 / 後五年主導）
    });
  }
  return daYunList;
}

function buildYearList(decadeStart, dayMaster) {
  const list = [];
  for (let y = decadeStart; y <= decadeStart + 9; y++) {
    const [yearGan, yearZhi] = getYearGanZhi(y);
    list.push({
      year: y,
      yearGan,
      yearZhi,
      //完整 2 字名（比肩/劫財/正印/偏印/食神/傷官/正官/七殺/正財/偏財）
      yearTenGod: getShenZhiWithDayMaster(dayMaster, yearGan),
    });
  }
  return list;
}

/**
 * 給西元年 + 日主，回傳該流年的十神 + 立春界定的期間
 *   period 從 `year` 的立春當天到「次年立春前一天」
 *   例：getFlowYearTenGod(2026, "己") → { year: 2026, tenGod: "正印", period: "2026/02/04-2027/02/03" }
 * @param {number} year - 西元年
 * @param {string} dayMaster - 日主天干（如「己」）
 * @returns {{ year: number, tenGod: string, period: string }}
 */
function getFlowYearTenGod(year, dayMaster) {
  const { date: startDate } = getLiChunInfo(year);
  const { date: nextStart } = getLiChunInfo(year + 1);

  //隔年立春前一天 = 流年最後一天
  const [ny, nm, nd] = nextStart.split("/").map(Number);
  const endObj = new Date(ny, nm - 1, nd - 1); //Date 自動處理跨月跨年
  const endDate = `${endObj.getFullYear()}/${String(endObj.getMonth() + 1).padStart(2, "0")}/${String(endObj.getDate()).padStart(2, "0")}`;

  const [yearGan] = getYearGanZhi(year);
  const tenGod = getShenZhiWithDayMaster(dayMaster, yearGan);

  return {
    year,
    tenGod,
    period: `${startDate}~${endDate}`,
  };
}

/**
 * 從 startYear 起連續 count 年的流年十神清單
 *   例：getFlowYearTenGodList(2026, "己", 10) → [{2026,正印,...}, {2027,偏印,...}, ..., {2035,...}]
 * @param {number} startYear - 起始西元年（含）
 * @param {string} dayMaster - 日主天干
 * @param {number} count - 連續幾年（>=1）
 * @returns {Array<{ year, tenGod, period }>}
 */
function getFlowYearTenGodList(startYear, dayMaster, count) {
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push(getFlowYearTenGod(startYear + i, dayMaster));
  }
  return list;
}

//—— 流月（節氣月）相關常數 ——

//五虎遁元：年干 → 該年寅月的天干（甲己年丙寅、乙庚年戊寅 …）
const WU_HU_DUN_YIN_GAN = {
  甲: "丙",
  己: "丙",
  乙: "戊",
  庚: "戊",
  丙: "庚",
  辛: "庚",
  丁: "壬",
  壬: "壬",
  戊: "甲",
  癸: "甲",
};

//lunar 年的 12 月支序（從寅月起算）
const LUNAR_MONTH_ZHI = [
  "寅",
  "卯",
  "辰",
  "巳",
  "午",
  "未",
  "申",
  "酉",
  "戌",
  "亥",
  "子",
  "丑",
];

//calendar 月 → 該月起始「節」（lunar-javascript 用簡體 key，需精確對應）+ 對應月支 + lunar 年偏移
//  丑月在立春前 → 干支算前一年 (lunarYearOffset = -1)；其他都當年
const CALENDAR_MONTH_JIE = {
  1: { jie: "小寒", zhi: "丑", lunarYearOffset: -1 },
  2: { jie: "立春", zhi: "寅", lunarYearOffset: 0 },
  3: { jie: "惊蛰", zhi: "卯", lunarYearOffset: 0 },
  4: { jie: "清明", zhi: "辰", lunarYearOffset: 0 },
  5: { jie: "立夏", zhi: "巳", lunarYearOffset: 0 },
  6: { jie: "芒种", zhi: "午", lunarYearOffset: 0 },
  7: { jie: "小暑", zhi: "未", lunarYearOffset: 0 },
  8: { jie: "立秋", zhi: "申", lunarYearOffset: 0 },
  9: { jie: "白露", zhi: "酉", lunarYearOffset: 0 },
  10: { jie: "寒露", zhi: "戌", lunarYearOffset: 0 },
  11: { jie: "立冬", zhi: "亥", lunarYearOffset: 0 },
  12: { jie: "大雪", zhi: "子", lunarYearOffset: 0 },
};

//月支 → 下一個「節」（簡體 key）
const NEXT_JIE_BY_ZHI = {
  丑: "立春",
  寅: "惊蛰",
  卯: "清明",
  辰: "立夏",
  巳: "芒种",
  午: "小暑",
  未: "立秋",
  申: "白露",
  酉: "寒露",
  戌: "立冬",
  亥: "大雪",
  子: "小寒",
};

//給西元年內某節氣的日期（"YYYY/MM/DD"）；查不到回 ""
function getJieQiDateForCalendarYear(calendarYear, jieName) {
  const solar = Solar.fromYmd(calendarYear, 6, 1);
  const jq = solar.getLunar().getJieQiTable()[jieName];
  if (!jq) return "";
  return `${jq.getYear()}/${String(jq.getMonth()).padStart(2, "0")}/${String(jq.getDay()).padStart(2, "0")}`;
}

//"YYYY/MM/DD" - 1 天 → "YYYY/MM/DD"（跨月跨年由 Date 自動處理）
function dateMinusOneDay(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("/").map(Number);
  const obj = new Date(y, m - 1, d - 1);
  return `${obj.getFullYear()}/${String(obj.getMonth() + 1).padStart(2, "0")}/${String(obj.getDate()).padStart(2, "0")}`;
}

//"YYYY/MM/DD" + 1 天 → "YYYY/MM/DD"
function dateAddOneDay(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("/").map(Number);
  const obj = new Date(y, m - 1, d + 1);
  return `${obj.getFullYear()}/${String(obj.getMonth() + 1).padStart(2, "0")}/${String(obj.getDate()).padStart(2, "0")}`;
}

//給 lunar 年 + 月支 → 該月柱干支（依五虎遁元）
function getMonthGanByLunarYearAndZhi(lunarYear, monthZhi) {
  const [yearGan] = getYearGanZhi(lunarYear);
  const startGan = WU_HU_DUN_YIN_GAN[yearGan];
  if (!startGan) return "";
  const zhiIdx = LUNAR_MONTH_ZHI.indexOf(monthZhi);
  if (zhiIdx === -1) return "";
  return GAN_LIST[(GAN_LIST.indexOf(startGan) + zhiIdx) % 10];
}

/**
 * 給西元年 + 日主，回傳該年 1~12 月各節氣月的月柱 + 十神 + 期間
 *   重要：
 *     - calendar 1 月 (丑月) 在立春前 → 干支屬「前一年」（例 2026/01 = 2025 乙巳年的己丑月）
 *     - calendar 2~12 月 → 立春後 → 干支屬「當年」
 *     - calendar 12 月 (子月) 結束日跨到次年小寒前一天（例 2026 子月結束於 2027/01/04）
 *   例：getFlowMonthList(2026, "己")[0] = { month: 1, gan: "己", zhi: "丑", ganZhi: "己丑", tenGod: "比肩", period: "2026/01/05-2026/02/03" }
 *       getFlowMonthList(2026, "己")[11] = { month: 12, gan: "庚", zhi: "子", ganZhi: "庚子", tenGod: "傷官", period: "2026/12/07-2027/01/04" }
 * @param {number} year - 西元年
 * @param {string} dayMaster - 日主天干
 * @returns {Array<{ month, gan, zhi, ganZhi, tenGod, period }>} 固定 12 筆
 */
function getFlowMonthList(year, dayMaster) {
  const list = [];
  for (let m = 1; m <= 12; m++) {
    const meta = CALENDAR_MONTH_JIE[m];
    const lunarYear = year + meta.lunarYearOffset;
    const gan = getMonthGanByLunarYearAndZhi(lunarYear, meta.zhi);

    //本月「節」起 → 下月「節」當天（節氣日視為前一月的最後一天，跟前端 mock 慣例對齊）
    //  m1：小寒當天起算（沒有前一個月可重疊）
    //  m2–12：上月節氣日已屬上個月，故本月從該節氣 + 1 天起算
    const rawStart = getJieQiDateForCalendarYear(year, meta.jie);
    const startDate = m === 1 ? rawStart : dateAddOneDay(rawStart);
    const nextJie = NEXT_JIE_BY_ZHI[meta.zhi];
    //12 月的下個節（小寒）在隔年
    const endCalendarYear = m === 12 ? year + 1 : year;
    const endDate = getJieQiDateForCalendarYear(endCalendarYear, nextJie);

    list.push({
      month: m,
      gan,
      zhi: meta.zhi,
      ganZhi: `${gan}${meta.zhi}`,
      tenGod: getShenZhiWithDayMaster(dayMaster, gan),
      period: `${startDate}~${endDate}`,
    });
  }
  return list;
}

//===========================================================================
// 主聚合：八字命盤
//===========================================================================

/**
 * 取得八字命盤
 * @param {number} year - 國曆年
 * @param {number} month - 國曆月
 * @param {number} day - 國曆日
 * @param {number} hour - 國曆時
 * @param {number} minute - 國曆分
 * @param {string|number} gender - 1: 男, 0: 女（內部統一轉成字串處理）
 */
function getBaziPlate(year, month, day, hour, minute, gender) {
  //gender 統一為字串（後續 anaHexagram 與 return 物件都用字串比對）
  gender = String(gender);

  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  const lunar = solar.getLunar();

  const { solarStr, lunarStr } = displayBirthdays(solar);

  const currentYear = new Date().getFullYear();
  const realAge = currentYear - year + 1;

  const eightChar = lunar.getEightChar();

  const baziBirth =
    eightChar.getYear() +
    "年 " +
    eightChar.getMonth() +
    "月 " +
    eightChar.getDay() +
    "日 " +
    eightChar.getTime() +
    "時";

  const data = {
    baziBirth,
    solarBirth: solarStr,
    lunarBirth: lunarStr,
    age: realAge,
    gender,
    yearColumn: {
      gan: eightChar.getYearGan(),
      zhi: eightChar.getYearZhi(),
      shiShenGan: toTraditional(eightChar.getYearShiShenGan()),
      hideGan: toTraditionalArray(eightChar.getYearHideGan()),
      shiShenZhi: toTraditionalArray(eightChar.getYearShiShenZhi()),
      diShi: toTraditional(eightChar.getYearDiShi()),
      naYin: toTraditional(eightChar.getYearNaYin()),
      xunKong: toTraditional(eightChar.getYearXunKong()),
    },
    monthColumn: {
      gan: eightChar.getMonthGan(),
      zhi: eightChar.getMonthZhi(),
      shiShenGan: toTraditional(eightChar.getMonthShiShenGan()),
      hideGan: toTraditionalArray(eightChar.getMonthHideGan()),
      shiShenZhi: toTraditionalArray(eightChar.getMonthShiShenZhi()),
      diShi: toTraditional(eightChar.getMonthDiShi()),
      naYin: toTraditional(eightChar.getMonthNaYin()),
      xunKong: toTraditional(eightChar.getMonthXunKong()),
    },
    dayColumn: {
      gan: eightChar.getDayGan(),
      zhi: eightChar.getDayZhi(),
      shiShenGan: toTraditional(eightChar.getDayShiShenGan()),
      hideGan: toTraditionalArray(eightChar.getDayHideGan()),
      shiShenZhi: toTraditionalArray(eightChar.getDayShiShenZhi()),
      diShi: toTraditional(eightChar.getDayDiShi()),
      naYin: toTraditional(eightChar.getDayNaYin()),
      xunKong: toTraditional(eightChar.getDayXunKong()),
    },
    timeColumn: {
      gan: eightChar.getTimeGan(),
      zhi: eightChar.getTimeZhi(),
      shiShenGan: toTraditional(eightChar.getTimeShiShenGan()),
      hideGan: toTraditionalArray(eightChar.getTimeHideGan()),
      shiShenZhi: toTraditionalArray(eightChar.getTimeShiShenZhi()),
      diShi: toTraditional(eightChar.getTimeDiShi()),
      naYin: toTraditional(eightChar.getTimeNaYin()),
      xunKong: toTraditional(eightChar.getTimeXunKong()),
    },
  };

  data.dayMaster = eightChar.getDayGan();
  data.daYunList = getDaYunList(eightChar, gender);
  data.kuMaHua = countKuMaHua(eightChar);
  data.physique = anaPhysique(eightChar);
  data.elements = countWuXing(eightChar);
  data.hexagram = anaHexagram(
    getBaziYearByLiChun(year, month, day, hour, minute),
    gender,
  );
  data.luckyElements = getLuckyElements(
    data.physique,
    getGanZhiElement(eightChar.getDayGan()),
  );

  return data;
}

//===========================================================================
// 干支關係分析
//===========================================================================

/**
 * 判斷命盤天干五合
 * @param {Object} plate - getBaziPlate 回傳物件
 * @param {boolean} [includeTime=true] - 是否納入時柱比對（不知時辰可關閉）
 * @returns {Array} 例如 [{ name: "甲己合", gans: ["甲","己"], positions: ["year","month"] }]
 */
function anaTianGanHe(plate, includeTime = true) {
  const positions = ["year", "month", "day", "time"];
  const gans = [
    plate.yearColumn.gan,
    plate.monthColumn.gan,
    plate.dayColumn.gan,
    plate.timeColumn.gan,
  ];

  if (!includeTime) {
    positions.pop();
    gans.pop();
  }

  const result = [];
  for (let i = 0; i < gans.length; i++) {
    for (let j = i + 1; j < gans.length; j++) {
      const pair = TIAN_GAN_HE_PAIRS.find(
        (p) =>
          (p.gans[0] === gans[i] && p.gans[1] === gans[j]) ||
          (p.gans[0] === gans[j] && p.gans[1] === gans[i]),
      );
      if (pair) {
        result.push({
          name: pair.name,
          gans: [gans[i], gans[j]],
          positions: [positions[i], positions[j]],
        });
      }
    }
  }
  return result;
}

/**
 * 判斷命盤地支所有相互關係（一次包辦九類）：
 *   合會類：三合(sanHe)、六合(liuHe)、半三合(banSanHe)
 *   衝害類：六衝(liuChong)、六害(liuHai)
 *   刑類：自刑(ziXing)、無禮之刑(wuLi)、無恩之刑(wuEn)、恃勢之刑(shiShi)
 * 三合需三支齊全；三合成立時該局的半三合會被抑制（避免重複）
 * 自刑：本專案定義為四柱地支只要出現 辰/亥/午/酉 任一個即成立（每個位置各算一筆）
 * @param {Object} plate - getBaziPlate 回傳物件
 * @param {boolean} [includeTime=true] - 是否納入時柱比對（不知時辰可關閉）
 * @returns {Object} 9 個 key 的物件，每筆 entry 形如 { name, zhis, positions, [bureau, element] }
 */
function anaDiZhiAspects(plate, includeTime = true) {
  const positions = ["year", "month", "day", "time"];
  const zhis = [
    plate.yearColumn.zhi,
    plate.monthColumn.zhi,
    plate.dayColumn.zhi,
    plate.timeColumn.zhi,
  ];

  if (!includeTime) {
    positions.pop();
    zhis.pop();
  }

  const result = {
    sanHe: [], //三合
    liuHe: [], //六合
    banSanHe: [], //半三合
    liuChong: [], //六衝
    liuHai: [], //六害
    ziXing: [], //自刑
    wuLi: [], //無禮之刑
    wuEn: [], //無恩之刑
    shiShi: [], //恃勢之刑
  };

  //1. 三合：三支齊全才成立（重複出現的同一支只取首次位置）
  const consumedBureaus = new Set();
  SAN_HE_BUREAUS.forEach((b) => {
    const idxList = b.zhis.map((target) => zhis.indexOf(target));
    if (idxList.every((i) => i !== -1)) {
      result.sanHe.push({
        name: `${b.bureau}三合`,
        bureau: b.bureau,
        element: b.element,
        zhis: [...b.zhis],
        positions: idxList.map((i) => positions[i]),
      });
      consumedBureaus.add(b.bureau);
    }
  });

  //2. 自刑：四柱地支出現 辰/亥/午/酉 任一個即成立（單支判定，每個位置獨立列出）
  zhis.forEach((z, i) => {
    if (SELF_PUNISHMENT_ZHIS.includes(z)) {
      result.ziXing.push({
        name: `${z}自刑`,
        zhis: [z],
        positions: [positions[i]],
      });
    }
  });

  //3. 雙層 loop：六合/半三合/六衝/六害（DI_ZHI_RELATIONS）+ 三刑（DI_ZHI_XING_PAIRS）
  //   半三合若該局已成立三合則抑制
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      //3a. 合/沖/害
      const rel = DI_ZHI_RELATIONS.find(
        (r) =>
          (r.zhis[0] === zhis[i] && r.zhis[1] === zhis[j]) ||
          (r.zhis[0] === zhis[j] && r.zhis[1] === zhis[i]),
      );
      if (
        rel &&
        !(rel.type === "banSanHe" && consumedBureaus.has(rel.bureau))
      ) {
        const entry = {
          name: rel.name,
          zhis: [zhis[i], zhis[j]],
          positions: [positions[i], positions[j]],
        };
        if (rel.bureau) entry.bureau = rel.bureau;
        result[rel.type].push(entry);
      }

      //3b. 三刑
      const xing = DI_ZHI_XING_PAIRS.find(
        (x) =>
          (x.zhis[0] === zhis[i] && x.zhis[1] === zhis[j]) ||
          (x.zhis[0] === zhis[j] && x.zhis[1] === zhis[i]),
      );
      if (xing) {
        result[xing.type].push({
          name: xing.name,
          zhis: [zhis[i], zhis[j]],
          positions: [positions[i], positions[j]],
        });
      }
    }
  }

  return result;
}

/**
 * 以「柱對」視角列出地支關係
 * 6 個柱對 (年月/年日/年時/月日/月時/日時) 各自彙整該對命中的：
 *   半三合(banSanHe)、六合(liuHe)、六沖(liuChong)、六害(liuHai)、三刑(wuLi/wuEn/shiShi)
 * 不含三合(三支關係)、自刑(單支關係)
 * 同一柱對可同時命中多種類型（例：巳申既是 liuHe 又是 wuEn）
 * @param {Object} plate - getBaziPlate 回傳物件
 * @param {boolean} [includeTime=true] - 是否納入時柱比對
 * @returns {Object} 例如 { yearMonth: [], yearDay: [{ type, name, zhis, [bureau] }, ...], ... }
 */
function anaDiZhiPairRelations(plate, includeTime = true) {
  const positions = ["year", "month", "day", "time"];
  const zhis = [
    plate.yearColumn.zhi,
    plate.monthColumn.zhi,
    plate.dayColumn.zhi,
    plate.timeColumn.zhi,
  ];

  if (!includeTime) {
    positions.pop();
    zhis.pop();
  }

  const pairKey = (a, b) => `${a}${b[0].toUpperCase()}${b.slice(1)}`;

  //初始化 6 個柱對為空陣列（依 includeTime 可能少於 6）
  const result = {};
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      result[pairKey(positions[i], positions[j])] = [];
    }
  }

  //雙層 loop：每對地支查 DI_ZHI_RELATIONS（合/沖/害/半三合）+ DI_ZHI_XING_PAIRS（三刑）
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      const key = pairKey(positions[i], positions[j]);

      //合/沖/害/半三合
      const rel = DI_ZHI_RELATIONS.find(
        (r) =>
          (r.zhis[0] === zhis[i] && r.zhis[1] === zhis[j]) ||
          (r.zhis[0] === zhis[j] && r.zhis[1] === zhis[i]),
      );
      if (rel) {
        const entry = {
          type: rel.type,
          name: rel.name,
          zhis: [zhis[i], zhis[j]],
        };
        if (rel.bureau) entry.bureau = rel.bureau;
        result[key].push(entry);
      }

      //三刑（無禮/無恩/恃勢）
      const xing = DI_ZHI_XING_PAIRS.find(
        (x) =>
          (x.zhis[0] === zhis[i] && x.zhis[1] === zhis[j]) ||
          (x.zhis[0] === zhis[j] && x.zhis[1] === zhis[i]),
      );
      if (xing) {
        result[key].push({
          type: xing.type,
          name: xing.name,
          zhis: [zhis[i], zhis[j]],
        });
      }
    }
  }

  return result;
}

/**
 * 流年地支 vs 命盤四柱地支：判斷流年地支對每個柱位形成的關係
 *   檢查項目：六合(liuHe) / 半三合(banSanHe) / 六沖(liuChong) / 六害(liuHai) / 三刑(xing) / 自刑(selfXing)
 *   一對 zhi 可同時命中多種關係（例：巳申既是六合又是三刑），故每個柱位回傳「陣列」
 *   無任何關係的柱位回空陣列 []
 *   自刑（selfXing）：流年地支 === 柱位地支，且該支為 辰/午/酉/亥 之一
 * @param {string} flowZhi - 流年地支（如「午」）
 * @param {Object} baziPlate - getBaziPlate 回傳物件
 * @param {boolean} [includeTime=true] - 是否納入時柱比對
 * @returns {{year: Array, month: Array, day: Array, [time]: Array}}
 *   每筆 entry 形如：{ type, name, zhis: [流年支, 柱位支], [bureau], [subType] }
 */
function getFlowZhiPillarRelations(flowZhi, baziPlate, includeTime = true) {
  const positions = ["year", "month", "day", "time"];
  const natalZhis = [
    baziPlate.yearColumn.zhi,
    baziPlate.monthColumn.zhi,
    baziPlate.dayColumn.zhi,
    baziPlate.timeColumn.zhi,
  ];
  if (!includeTime) {
    positions.pop();
    natalZhis.pop();
  }

  const result = {};
  for (let i = 0; i < positions.length; i++) {
    const natalZhi = natalZhis[i];
    const relations = [];

    //自刑：流年地支與柱位地支相同，且該支為 辰/午/酉/亥
    if (flowZhi === natalZhi && SELF_PUNISHMENT_ZHIS.includes(flowZhi)) {
      relations.push({
        type: "selfXing",
        name: `${flowZhi}自刑`,
        zhis: [flowZhi, natalZhi],
      });
    }

    //六合 / 半三合 / 六沖 / 六害
    const rel = DI_ZHI_RELATIONS.find(
      (r) =>
        (r.zhis[0] === flowZhi && r.zhis[1] === natalZhi) ||
        (r.zhis[0] === natalZhi && r.zhis[1] === flowZhi),
    );
    if (rel) {
      const entry = {
        type: rel.type,
        name: rel.name,
        zhis: [flowZhi, natalZhi],
      };
      if (rel.bureau) entry.bureau = rel.bureau;
      relations.push(entry);
    }

    //三刑（無禮 / 無恩 / 恃勢）
    const xing = DI_ZHI_XING_PAIRS.find(
      (x) =>
        (x.zhis[0] === flowZhi && x.zhis[1] === natalZhi) ||
        (x.zhis[0] === natalZhi && x.zhis[1] === flowZhi),
    );
    if (xing) {
      relations.push({
        type: "xing",
        subType: xing.type,
        name: xing.name,
        zhis: [flowZhi, natalZhi],
      });
    }

    result[positions[i]] = relations;
  }
  return result;
}

/**
 * 流年天干 vs 命盤四柱天干：判斷形成的天干五合
 *   檢查項目：甲己合 / 乙庚合 / 丙辛合 / 丁壬合 / 戊癸合
 *   一柱頂多命中一組（每個天干只與固定的另一個天干合）
 *   無命中的柱位不會出現在結果裡
 * @param {Object} baziPlate - getBaziPlate 回傳物件
 * @param {string} yearGan - 流年天干（如「丙」）
 * @param {boolean} [includeTime=true] - 是否納入時柱比對
 * @returns {Array<{ pillar, gan, tenGod, name }>}
 *   例：[{ pillar: "year", gan: "辛", tenGod: "食神", name: "丙辛合" }]
 */
function getFlowGanHe(baziPlate, yearGan, includeTime = true) {
  const positions = ["year", "month", "day", "time"];
  const cols = [
    baziPlate.yearColumn,
    baziPlate.monthColumn,
    baziPlate.dayColumn,
    baziPlate.timeColumn,
  ];
  if (!includeTime) {
    positions.pop();
    cols.pop();
  }

  const result = [];
  for (let i = 0; i < positions.length; i++) {
    const natalGan = cols[i].gan;
    const pair = TIAN_GAN_HE_PAIRS.find(
      (p) =>
        (p.gans[0] === yearGan && p.gans[1] === natalGan) ||
        (p.gans[0] === natalGan && p.gans[1] === yearGan),
    );
    if (pair) {
      result.push({
        pillar: positions[i],
        gan: natalGan,
        tenGod: cols[i].shiShenGan, //該柱天干 vs 日主的十神
        name: `${pair.name}合`,
      });
    }
  }
  return result;
}

//兩個地支是否「六沖」（子午/丑未/寅申/卯酉/辰戌/巳亥；順序不拘）
function isLiuChong(a, b) {
  return DI_ZHI_RELATIONS.some(
    (r) =>
      r.type === "liuChong" &&
      ((r.zhis[0] === a && r.zhis[1] === b) ||
        (r.zhis[0] === b && r.zhis[1] === a)),
  );
}

//兩個天干是否「五合」（甲己/乙庚/丙辛/丁壬/戊癸；順序不拘）
function isTianGanHe(a, b) {
  return TIAN_GAN_HE_PAIRS.some(
    (p) =>
      (p.gans[0] === a && p.gans[1] === b) ||
      (p.gans[0] === b && p.gans[1] === a),
  );
}

module.exports = {
  getBaziPlate,
  buildYearList,
  formatSimpleShenZhi,
  getShenZhiWithDayMaster,
  isLiuChong,
  isTianGanHe,
  getYearGanZhi,
  getBaziYearByLiChun,
  getFlowZhiPillarRelations,
  getFlowGanHe,
  getFlowYearTenGod,
  getFlowYearTenGodList,
  getFlowMonthList,
  getLiChunInfo,
  anaTianGanHe,
  anaDiZhiAspects,
  anaDiZhiPairRelations,
};
