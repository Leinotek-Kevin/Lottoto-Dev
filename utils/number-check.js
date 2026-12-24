//買前健檢：號碼組合分析＋「如果近 N 個月每期都買」回測
//  只回顧過去，不預測；文案不可出現「必中」「提高中獎率」這類說法

//各彩種規則
//  pick：要選幾個號碼；max：號碼範圍 1–max；cost：每注金額
//  secondMax：威力彩第二區範圍
const GAMES = {
  0: { name: "大樂透", pick: 6, max: 49, cost: 50 },
  1: { name: "威力彩", pick: 6, max: 38, cost: 100, secondMax: 8 },
  2: { name: "今彩539", pick: 5, max: 39, cost: 50 },
};

//獎金固定的獎項：當期獎金資料還沒同步時用這裡補
//  （浮動獎項如頭獎、二獎查不到時回 null，不猜）
const FIXED_PRIZES = {
  0: { 五獎: 2000, 六獎: 1000, 七獎: 400, 普獎: 400 },
  1: { 三獎: 150000, 四獎: 20000, 五獎: 4000, 六獎: 800, 七獎: 400, 八獎: 200, 玖獎: 100, 普獎: 100 },
  2: { 二獎: 20000, 三獎: 300, 四獎: 50 },
};

const BIRTHDAY_MAX = 31;
const SUM_NEAR_RATIO = 0.1;

//對獎：回傳獎項名稱，沒中回 null
//  main：一般號碼對中數；extra：大樂透特別號／威力彩第二區是否對中
function prizeName(type, main, extra) {
  if (type === 0) {
    if (main === 6) return "頭獎";
    if (main === 5) return extra ? "二獎" : "三獎";
    if (main === 4) return extra ? "四獎" : "五獎";
    if (main === 3) return extra ? "六獎" : "普獎";
    if (main === 2 && extra) return "七獎";
    return null;
  }
  if (type === 1) {
    if (main === 6) return extra ? "頭獎" : "二獎";
    if (main === 5) return extra ? "三獎" : "四獎";
    if (main === 4) return extra ? "五獎" : "六獎";
    if (main === 3) return extra ? "七獎" : "玖獎";
    if (main === 2 && extra) return "八獎";
    if (main === 1 && extra) return "普獎";
    return null;
  }
  if (type === 2) {
    return { 5: "頭獎", 4: "二獎", 3: "三獎", 2: "四獎" }[main] || null;
  }
  return null;
}

//檢查輸入；回傳錯誤訊息，沒問題回 null
function validate(type, numbers, secondNumber) {
  const game = GAMES[type];
  if (!game) return "type 只支援 0 大樂透、1 威力彩、2 今彩539";
  if (!Array.isArray(numbers) || numbers.length !== game.pick) {
    return `${game.name}要選 ${game.pick} 個號碼`;
  }
  if (numbers.some((n) => !Number.isInteger(n) || n < 1 || n > game.max)) {
    return `${game.name}號碼範圍是 1–${game.max}`;
  }
  if (new Set(numbers).size !== numbers.length) return "號碼不可重複";
  if (game.secondMax) {
    if (!Number.isInteger(secondNumber) || secondNumber < 1 || secondNumber > game.secondMax) {
      return `${game.name}第二區要選 1 個號碼（1–${game.secondMax}）`;
    }
  }
  return null;
}

//上半部：號碼組合分析（每列附 app 直接顯示的文字）
function analyze(type, numbers) {
  const game = GAMES[type];
  const sorted = [...numbers].sort((a, b) => a - b);
  const k = game.pick;

  //生日數字：1–31 的號碼。很多人用生日選號，中獎時較容易和人平分
  const birthdayCount = sorted.filter((n) => n <= BIRTHDAY_MAX).length;
  const birthdayLimit = Math.ceil((k * BIRTHDAY_MAX) / game.max) + 1;
  const birthdayHigh = birthdayCount >= birthdayLimit;

  //奇偶
  const odd = sorted.filter((n) => n % 2 === 1).length;
  const even = k - odd;
  const oddLow = Math.floor((k - 1) / 2); //6 個：2–4 正常；5 個：2–3 正常
  const oddHigh = k - oddLow;
  let oddEvenLevel = "normal";
  if (odd === k) oddEvenLevel = "all_odd";
  else if (even === k) oddEvenLevel = "all_even";
  else if (odd > oddHigh) oddEvenLevel = "more_odd";
  else if (odd < oddLow) oddEvenLevel = "more_even";
  const oddEvenWord = {
    normal: "正常",
    all_odd: "全是奇數",
    all_even: "全是偶數",
    more_odd: "偏奇數",
    more_even: "偏偶數",
  }[oddEvenLevel];

  //連號：連續的號碼分成一組，例：[12,13,14]
  const runs = [];
  let run = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      run.push(sorted[i]);
    } else {
      if (run.length > 1) runs.push(run);
      run = [sorted[i]];
    }
  }
  if (run.length > 1) runs.push(run);
  const longestRun = runs.reduce((m, r) => Math.max(m, r.length), 0);

  //總和，和隨機選號的平均值比
  const sum = sorted.reduce((a, b) => a + b, 0);
  const average = (k * (game.max + 1)) / 2;
  let sumLevel = "near";
  if (sum < average * (1 - SUM_NEAR_RATIO)) sumLevel = "low";
  else if (sum > average * (1 + SUM_NEAR_RATIO)) sumLevel = "high";
  const sumWord = { near: "接近", low: "低", high: "高" }[sumLevel];

  //標題：挑最值得一提的一點
  let headline = "號碼分布均衡，看起來不錯";
  if (birthdayHigh) headline = "生日數字偏多，容易撞號";
  else if (oddEvenLevel === "all_odd" || oddEvenLevel === "all_even") headline = "奇偶全倒向一邊";
  else if (longestRun >= 3 || runs.length >= 2) headline = "連號偏多，號碼擠在一起";
  else if (sumLevel === "low") headline = "號碼集中在小號";
  else if (sumLevel === "high") headline = "號碼集中在大號";
  else if (oddEvenLevel !== "normal") headline = `奇偶有點${oddEvenLevel === "more_odd" ? "偏奇" : "偏偶"}`;

  return {
    numbers: sorted,
    headline,
    birthday: {
      count: birthdayCount,
      high: birthdayHigh,
      text: `${birthdayCount} 個${birthdayHigh ? "，偏多" : "，正常"}`,
    },
    oddEven: {
      odd,
      even,
      level: oddEvenLevel,
      text: `${odd} 比 ${even}，${oddEvenWord}`,
    },
    consecutive: {
      groups: runs,
      text: runs.length
        ? runs.map((r) => r.map((n) => String(n).padStart(2, "0")).join("、")).join("；")
        : "沒有",
    },
    sum: {
      value: sum,
      average,
      level: sumLevel,
      text:
        sumLevel === "near"
          ? `${sum}，接近平均 ${average}`
          : `${sum}，比平均 ${average} ${sumWord}`,
    },
  };
}

function parseNumbers(str) {
  return String(str || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "")
    .map(Number);
}

//下半部：拿使用者的號碼去對每一期歷史獎號
//  records：同一彩種的開獎紀錄（任意順序）
function backtest(type, numbers, secondNumber, records) {
  const game = GAMES[type];
  const mine = new Set(numbers);
  const distribution = Array(game.pick + 1).fill(0);
  const hits = [];
  let best = null;
  let totalPrize = 0;
  let pendingPrize = false;

  const sorted = [...records].sort((a, b) => (a.date < b.date ? 1 : -1));

  for (const r of sorted) {
    const drawn = parseNumbers(r.number);
    const matched = drawn.filter((n) => mine.has(n)).sort((a, b) => a - b);
    const main = matched.length;

    let extra = false;
    if (type === 0) extra = mine.has(Number(r.specialNumber));
    if (type === 1) extra = Number(r.specialNumber) === secondNumber;

    distribution[main]++;

    const prize = prizeName(type, main, extra);
    let amount = null;
    if (prize) {
      const row = (r.prizes || []).find((p) => p.name === prize);
      if (row && row.amount > 0) amount = row.amount;
      else if (FIXED_PRIZES[type][prize]) amount = FIXED_PRIZES[type][prize];
      //頭獎無人中時當期獎金是 0，或當期獎金還沒同步：金額未知
      if (amount == null) pendingPrize = true;
      else totalPrize += amount;
    }

    const draw = {
      issue: r.issue,
      date: r.date,
      matched,
      matchedCount: main,
      extraMatched: extra,
      prize,
      amount,
    };
    if (prize) hits.push(draw);

    //最接近的一次：對中最多，同數時看特別號／第二區，再同就取最近一期
    if (
      !best ||
      main > best.matchedCount ||
      (main === best.matchedCount && extra && !best.extraMatched)
    ) {
      best = draw;
    }
  }

  const draws = sorted.length;
  return {
    draws,
    from: draws ? sorted[draws - 1].date : null,
    to: draws ? sorted[0].date : null,
    cost: draws * game.cost,
    costPerDraw: game.cost,
    winCount: hits.length,
    totalPrize,
    //有獎項金額未知（例：頭獎無人中、當期獎金尚未更新）時為 true，totalPrize 不含該筆
    totalPrizeIncomplete: pendingPrize,
    closest: best && best.matchedCount > 0 ? best : null,
    //distribution[i]：對中 i 個一般號碼的期數
    distribution,
    hits,
  };
}

module.exports = { GAMES, validate, analyze, backtest, prizeName, parseNumbers };
