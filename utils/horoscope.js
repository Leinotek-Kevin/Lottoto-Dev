//—— 星座運勢（財運頁的輔助內容）——
//  八字為主、星座為輔：只回傳整體、愛情、工作、健康，
//  不回傳星座的財運、幸運色、幸運數字、方位、吉時，避免和八字結果矛盾
//  資料來源：fortunes collection（fortune-crawer 每日爬取）

const Fortune = require("../models").fortune;

//星座日期區間，與資料來源的 elementPeriod 一致（elementID 1 白羊 … 12 雙魚）
//  [起始月, 起始日]：該日起屬於此星座
const SIGN_STARTS = [
  { id: 10, month: 1, day: 1 }, //摩羯（12/22–01/19）跨年，年初的部分
  { id: 11, month: 1, day: 20 },
  { id: 12, month: 2, day: 19 },
  { id: 1, month: 3, day: 21 },
  { id: 2, month: 4, day: 20 },
  { id: 3, month: 5, day: 21 },
  { id: 4, month: 6, day: 22 },
  { id: 5, month: 7, day: 23 },
  { id: 6, month: 8, day: 23 },
  { id: 7, month: 9, day: 23 },
  { id: 8, month: 10, day: 24 },
  { id: 9, month: 11, day: 23 },
  { id: 10, month: 12, day: 22 },
];

//國曆生日 YYYY-MM-DD → 星座 id（1–12）
function getSignId(birthday) {
  const [, m, d] = birthday.split("-").map(Number);
  const key = m * 100 + d;
  let id = SIGN_STARTS[0].id;
  for (const s of SIGN_STARTS) {
    if (key >= s.month * 100 + s.day) id = s.id;
  }
  return id;
}

const aspect = (index, detail) => ({
  index: Number.isFinite(index) ? index : null,
  detail: detail && detail.trim() ? detail.trim() : null,
});

/**
 * 取得指定日期的星座運勢；沒有資料，或資料不是當天的 → null（app 只顯示八字財運）
 * @param {string} birthday YYYY-MM-DD
 * @param {string} date YYYY-MM-DD（台灣時間）
 */
async function getHoroscope(birthday, date) {
  const signId = getSignId(birthday);
  const doc = await Fortune.findOne({ elementID: signId }).lean();
  if (!doc || doc.recordDate !== date) return null;

  return {
    signId,
    sign: doc.elementName,
    recordDate: doc.recordDate,
    total: aspect(doc.totalFortuneIndex, doc.totalFortuneDetail),
    love: aspect(doc.loveFortuneIndex, doc.loveFortuneDetail),
    //資料來源沒有工作運勢的說明文字，只有分數
    work: aspect(doc.workFortuneIndex, null),
    health: aspect(doc.healthFortuneIndex, doc.healthFortuneDetail),
  };
}

module.exports = { getHoroscope, getSignId };
