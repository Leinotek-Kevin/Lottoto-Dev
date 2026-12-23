//—— 每日特殊日與運勢分數 ——
//  複製自 aAibo（YuanChen）utils/flow-calendar-util.js @ 2782ef0 的 getDaySpecial / getDayFortune，
//  只取這兩段（不含流日月曆）；請勿在此修改演算法，要改時兩邊同步。

const {
  getShenZhiWithDayMaster,
  isLiuChong,
  isTianGanHe,
  getFlowZhiPillarRelations,
} = require("./bazi-calculator");
const {
  PILLAR_RELATION,
  SELF_XING,
  SELF_XING_COMMON,
} = require("./flow-dictionary");

/* ── 流日「特殊日」偵測（某日干支 × 個人命盤）──────────────────────────
 * 六個特殊日（前端顯示白話名；後台偵測用八字神煞/十神）：
 *   🟡 好   ：桃花日、得財日
 *   🔴 警示 ：犯小人、車關日、財損日
 * mark 顏色代號：又好又壞 → 2(獨立)；否則有任一警示 → -1(紅)；有任一好 → 1(黃)；都沒有 → 0(灰)
 * ⚠️ 六個偵測規則「一個一個」補；規則未定前先回 false。
 */
const BAD_SPECIALS = ["犯小人", "車關日", "財損日"]; // 🔴 -1
const GOOD_SPECIALS = ["桃花日", "得財日"]; // 🟡 1

// 使用者四柱（年月日時）地支陣列
function natalZhis(baziPlate) {
  return ["yearColumn", "monthColumn", "dayColumn", "timeColumn"]
    .map((col) => baziPlate?.[col]?.zhi)
    .filter(Boolean);
}

// 命盤天干（年/月/時）是否透出某十神（日干為日主本身不計）
function natalHasTenGodInGan(baziPlate, tenGod) {
  return ["yearColumn", "monthColumn", "timeColumn"].some(
    (col) => baziPlate?.[col]?.shiShenGan === tenGod,
  );
}

// 命盤天干是否透出財星（年/月/時；日干為日主本身不計）
function natalHasWealthInGan(baziPlate) {
  return ["yearColumn", "monthColumn", "timeColumn"].some((col) =>
    isWealthStar(baziPlate?.[col]?.shiShenGan),
  );
}

// 命盤「財星透干」那一柱的天干，是否與流日天干五合（財被合走）
//   → 得財 / 破財 兩邊都是「第一優先」判斷：命中即 破財、且不得財
function isWealthCombinedAway(baziPlate, dayGan) {
  return ["yearColumn", "monthColumn", "timeColumn"].some((col) => {
    const c = baziPlate?.[col];
    return c && isWealthStar(c.shiShenGan) && isTianGanHe(c.gan, dayGan);
  });
}

// 車關日用：寅申 / 巳亥（驛馬沖）
const CAR_CLASH_PAIRS = [
  ["寅", "申"],
  ["巳", "亥"],
];
const isCarClash = (a, b) =>
  CAR_CLASH_PAIRS.some(
    ([x, y]) => (a === x && b === y) || (a === y && b === x),
  );

// 財星（正財/偏財）
const isWealthStar = (tenGod) => tenGod === "正財" || tenGod === "偏財";
// 比劫（比肩/劫財）
const isBiJie = (tenGod) => tenGod === "比肩" || tenGod === "劫財";
// 官殺（正官/七殺）
const isGuanSha = (tenGod) => tenGod === "正官" || tenGod === "七殺";
// 食傷（食神/傷官）
const isShiShang = (tenGod) => tenGod === "食神" || tenGod === "傷官";
// 印星（正印/偏印）
const isYin = (tenGod) => tenGod === "正印" || tenGod === "偏印";

// 六個特殊日偵測。ctx = { dayGan, dayZhi, baziPlate, dayTenGod, isStrong }
//   dayTenGod = 流日天干 vs 日主的十神（一次算好）；isStrong = 身強
function isPeachBlossom(ctx) {
  // 桃花日：使用者「日柱地支」六沖「流日地支」
  const natalDayZhi = ctx.baziPlate.dayColumn?.zhi;
  return !!natalDayZhi && isLiuChong(natalDayZhi, ctx.dayZhi);
}
function isWealthGain(ctx) {
  // 第一優先但書：命盤財星柱天干 五合 流日天干 → 財被合走，絕不得財
  if (ctx.wealthCombinedAway) return false;
  // 身強遇財星（能任財）／ 身弱走劫財 且 命盤天干透財星（劫財幫身護財）
  if (ctx.isStrong) return isWealthStar(ctx.dayTenGod);
  return ctx.dayTenGod === "劫財" && natalHasWealthInGan(ctx.baziPlate);
}
function isWealthLoss(ctx) {
  // 第一優先：命盤財星柱天干 五合 流日天干 → 財被合走 = 破財
  if (ctx.wealthCombinedAway) return true;
  // 身弱遇財星（財多身弱扛不住）／ 身強遇比劫（比肩/劫財 奪財）
  return ctx.isStrong ? isBiJie(ctx.dayTenGod) : isWealthStar(ctx.dayTenGod);
}
function isVillain(ctx) {
  // 犯小人：身弱遇七殺 / 身強遇正印或偏印
  return ctx.isStrong
    ? ctx.dayTenGod === "正印" || ctx.dayTenGod === "偏印"
    : ctx.dayTenGod === "七殺";
}
function isCarCrash(ctx) {
  // 車關日：流日地支與四柱任一地支形成 寅申 / 巳亥 沖（驛馬沖）
  return natalZhis(ctx.baziPlate).some((z) => isCarClash(z, ctx.dayZhi));
}

// id → 名稱 → 偵測函式（id 固定、不隨陣列順序變動）
const SPECIAL_DETECTORS = [
  [1, "桃花日", isPeachBlossom],
  [2, "得財日", isWealthGain],
  [3, "犯小人", isVillain],
  [4, "車關日", isCarCrash],
  [5, "財損日", isWealthLoss],
];

/**
 * 某日 × 命盤 → 今天有哪些特殊日 + 該標的 mark 顏色
 * @param {string} dayGanZhi 當日日柱干支，如「庚戌」
 * @param {object} baziPlate 使用者八字命盤（無則回空 / 灰）
 * @returns {{ specialDays: {id:number, specialDay:string}[], mark: -1|0|1|2 }}
 */
function getDaySpecial(dayGanZhi, baziPlate) {
  if (!baziPlate || !dayGanZhi) return { specialDays: [], mark: 0 };

  const dayGan = dayGanZhi.charAt(0);
  const dayMaster = baziPlate.dayMaster;
  const ctx = {
    dayGan,
    dayZhi: dayGanZhi.charAt(1),
    baziPlate,
    // 一次算好，偵測共用（避免各自重算）
    dayTenGod: dayMaster ? getShenZhiWithDayMaster(dayMaster, dayGan) : null,
    isStrong: baziPlate.physique === "身強",
    // 財被合走（得財/破財第一優先）：命盤財星柱天干 五合 流日天干
    wealthCombinedAway: isWealthCombinedAway(baziPlate, dayGan),
  };

  // specialDays 改回 {id, specialDay} 物件；mark 用的好壞旗標在迴圈內順便算（不再 re-scan）
  const specialDays = [];
  let hasBad = false;
  let hasGood = false;
  for (const [id, name, detect] of SPECIAL_DETECTORS) {
    if (!detect(ctx)) continue;
    specialDays.push({ id, specialDay: name });
    if (BAD_SPECIALS.includes(name)) hasBad = true;
    if (GOOD_SPECIALS.includes(name)) hasGood = true;
  }

  // 又好又壞 → 2（獨立標）；否則壞優先(-1) → 好(1) → 都沒有(0)
  const mark = hasBad && hasGood ? 2 : hasBad ? -1 : hasGood ? 1 : 0;

  return { specialDays, mark };
}
/* ──────────────────────────────────────────────────────────────────── */

/* ── 今日運勢分數（財運/事業/愛情，0-100）──────────────────────────────
 * 事業＝時支、愛情＝日支，用 getFlowZhiPillarRelations 看該柱位的沖合刑害：
 *   原則「宮位被動就扣分」，扣分輕重：害 > 沖 > 刑 > 合（合也扣、只是最輕）
 *   事業(時支)：害/沖/刑/合 都扣，自刑不算
 *   愛情(日支)：害/合 扣、六沖「反而加分」(沖動夫妻宮=桃花動)，三刑/自刑不算
 * 乾淨日子（無關係）用「日干支+日主+面向」算的固定微浮動 -6~+6 讓分數參差。
 * 財運＝特殊處理（財星），待定，先回 null。
 */
const FORTUNE_BASE = 75;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// 四柱關係計分權重（負＝宮位受動扣分）；愛情逢沖另有 +15 override（夫妻宮動→桃花）
//  哪一柱該影響哪個面向，交給 flow-dictionary 的 aspects 標籤決定（四柱模型，與解析同源）
const REL_WEIGHT = {
  liuHai: -20,
  liuChong: -15,
  xing: -10,
  selfXing: -8,
  liuHe: -5,
  banSanHe: -5,
};
const LOVE_CHONG_BONUS = 15; // 愛情逢沖：夫妻宮被沖動 → 異性緣/桃花轉旺（唯一正向關係）
const SCORE_ASPECTS = ["career", "love", "money"]; // 詳細解析三面向（對應分數 career/love/wealth）
// 事業額外（流日天干十神走正官時）：身強加分 / 身弱扣分；命盤透傷官又走正官 → 傷官見官再扣
const CAREER_ZHENGGUAN = 15;
const CAREER_SHANGGUAN_JIANGUAN = -20;
// 愛情額外（流日天干十神）：配偶星(男看財星/女看官殺)加分；比劫(情敵/競爭)扣分（較輕）
const LOVE_SPOUSE_STAR = 8;
const LOVE_BIJIE = -8;
// 財運（複用得財/財損/財被合走 + 中性日十神微調：身強食傷生財 / 身弱印星助任財）
const WEALTH_COMBINED = -25; // 財被合走（但書，最重）
const WEALTH_GAIN = 18; // 得財日
const WEALTH_LOSS = -18; // 財損日
const WEALTH_NEUTRAL = 10; // 中性日：身強走食傷 / 身弱走印星

// 固定微浮動 -6~+6：由「日干支+日主+面向」決定（deterministic，同日同人同面向永遠同值）
function dailyJitter(dayGanZhi, dayMaster, aspect) {
  const s = `${dayGanZhi}${dayMaster || ""}${aspect}`;
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return (Math.abs(h) % 13) - 6;
}

// 某（柱, 關係）在 flow-dictionary 覆蓋到我們三面向的哪些（只算無 audience 的通用事件）
//  哪一柱影響哪個面向，完全由字典 aspects 標籤決定 → 分數與解析同源、四柱模型
function relAspectsOfDict(pillar, relType, flowZhi) {
  const evs =
    relType === "selfXing"
      ? (SELF_XING[flowZhi]?.events || []).concat(SELF_XING_COMMON.events)
      : PILLAR_RELATION[pillar]?.[relType]?.events || [];
  const hit = new Set();
  for (const e of evs) {
    if (e.audience) continue; // 先不分眾：只算通用事件
    for (const a of e.aspects) if (SCORE_ASPECTS.includes(a)) hit.add(a);
  }
  return hit;
}

/**
 * 某日 × 命盤 → 今日運勢分數（四柱模型；與 fortune-detail 解析同一批命中）
 *   關係計分：流日支 vs 四柱每一柱的沖合刑害/自刑，權重加到「字典把該關係標到的面向」
 *   十神計分：正官/傷官見官(事業)、配偶星/比劫(愛情)、財被合走/得財/財損/中性(財運)
 * @param {string} dayGanZhi 當日日柱干支「庚戌」
 * @param {object} baziPlate 使用者命盤
 * @returns {{ wealth:number|null, career:number|null, love:number|null }}（0-100）
 */
function getDayFortune(dayGanZhi, baziPlate) {
  if (!baziPlate) return { wealth: null, career: null, love: null };
  const dm = baziPlate.dayMaster;
  const flowGan = dayGanZhi.charAt(0);
  const flowZhi = dayGanZhi.charAt(1);
  const rel = getFlowZhiPillarRelations(flowZhi, baziPlate);
  const dayTenGod = dm ? getShenZhiWithDayMaster(dm, flowGan) : null;
  const isStrong = baziPlate.physique === "身強";

  // ── 關係計分（四柱全掃）；同一（柱,關係,面向）只計一次 ──
  const delta = { career: 0, love: 0, money: 0 };
  const counted = new Set();
  for (const pillar of Object.keys(rel)) {
    for (const r of rel[pillar] || []) {
      for (const a of relAspectsOfDict(pillar, r.type, flowZhi)) {
        const key = `${pillar}|${r.type}|${a}`;
        if (counted.has(key)) continue;
        counted.add(key);
        delta[a] +=
          a === "love" && r.type === "liuChong"
            ? LOVE_CHONG_BONUS
            : REL_WEIGHT[r.type] || 0;
      }
    }
  }

  // ── 十神計分（沿用既有邏輯）──
  // 事業：走正官（身強+/身弱-）；命盤透傷官又走正官 → 傷官見官再扣
  if (dayTenGod === "正官") {
    delta.career += isStrong ? CAREER_ZHENGGUAN : -CAREER_ZHENGGUAN;
    if (natalHasTenGodInGan(baziPlate, "傷官")) {
      delta.career += CAREER_SHANGGUAN_JIANGUAN;
    }
  }
  // 愛情：配偶星(男看財星/女看官殺)加分 + 比劫扣分
  const isMale = String(baziPlate.gender) === "1";
  if (isMale ? isWealthStar(dayTenGod) : isGuanSha(dayTenGod)) {
    delta.love += LOVE_SPOUSE_STAR;
  }
  if (isBiJie(dayTenGod)) delta.love += LOVE_BIJIE;
  // 財運：財被合走(但書,最重) > 得財 > 財損 > 中性日(身強食傷 / 身弱印星)
  const wealthCombinedAway = isWealthCombinedAway(baziPlate, flowGan);
  const wctx = { dayTenGod, isStrong, baziPlate, wealthCombinedAway };
  if (wealthCombinedAway) delta.money += WEALTH_COMBINED;
  else if (isWealthGain(wctx)) delta.money += WEALTH_GAIN;
  else if (isWealthLoss(wctx)) delta.money += WEALTH_LOSS;
  else if (isStrong && isShiShang(dayTenGod)) delta.money += WEALTH_NEUTRAL;
  else if (!isStrong && isYin(dayTenGod)) delta.money += WEALTH_NEUTRAL;

  const score = (aspect, jitterKey) =>
    clamp(
      FORTUNE_BASE + delta[aspect] + dailyJitter(dayGanZhi, dm, jitterKey),
      40,
      95,
    );

  return {
    wealth: score("money", "wealth"),
    career: score("career", "career"),
    love: score("love", "love"),
  };
}

module.exports = { getDaySpecial, getDayFortune };
