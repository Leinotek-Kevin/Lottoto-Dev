//一次性：補爬歷史開獎紀錄，並把舊的 8 碼期號校正為官方 9 碼
//
//  用法：
//    node scripts/backfill-records.js                 試跑（只抓資料、比對，不寫入）
//    node scripts/backfill-records.js --apply         寫入資料庫
//    node scripts/backfill-records.js --from=2023     起始年份（預設：今年往前 3 年）
//
//  寫入步驟：
//    1. 既有紀錄的日期統一成 YYYY/MM/DD（upsert 以日期比對）
//    2. 以 { type, date } upsert 各年度資料（期號、號碼、各獎項獎金以官方為準）
//    3. Newest 的期號改成對應那期的官方期號
//    4. 建立 { type, date } 唯一索引
//
//  部署順序：先部署新版 history-record（預設只回 24/30 期），再執行 --apply，
//  否則舊版 API 會把幾百筆資料一次回給 app。

require("dotenv").config();
const mongoose = require("mongoose");
//試跑不可動到資料庫：關掉 Mongoose 連線時自動建立索引，寫入模式最後再 syncIndexes
mongoose.set("autoIndex", false);
const Record = require("../models").record;
const Newest = require("../models").newest;
const {
  fetchYear,
  upsertDraws,
  normalizeDate,
  getTaiwanYear,
  ALL_TYPES,
} = require("../crawer/record-crawer");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const fromArg = args.find((a) => a.startsWith("--from="));
const CURRENT_YEAR = getTaiwanYear();
const FROM_YEAR = fromArg ? Number(fromArg.split("=")[1]) : CURRENT_YEAR - 3;

//號碼比對：忽略前導零與分隔符差異
const sameNumbers = (a, b) =>
  String(a).split(",").map(Number).join(",") ===
  String(b).split(",").map(Number).join(",");

async function main() {
  console.log(
    `${APPLY ? "【寫入模式】" : "【試跑模式，不寫入】"} ${FROM_YEAR}–${CURRENT_YEAR}`
  );
  await mongoose.connect(process.env.MONGODB_CONNECTION.trim());

  //—— 1. 抓取所有年度資料 ——
  const fetched = {}; // type -> draws[]
  for (const type of ALL_TYPES) {
    fetched[type] = [];
    for (let year = FROM_YEAR; year <= CURRENT_YEAR; year++) {
      const draws = await fetchYear(type, year);
      fetched[type].push(...draws);
    }
  }

  //—— 2. 檢查抓到的資料 ——
  let problems = 0;
  console.log("\n抓取結果：");
  for (const type of ALL_TYPES) {
    const draws = fetched[type];
    const dates = new Set(draws.map((d) => d.date));
    const issues = new Set(draws.map((d) => d.issue));
    const badIssue = draws.filter((d) => !/^\d{9}$/.test(d.issue));
    const withPrizes = draws.filter((d) => d.prizes && d.prizes.length).length;
    const sorted = [...draws].sort((a, b) => a.date.localeCompare(b.date));
    console.log(
      `  type ${type}：${draws.length} 期，${sorted[0]?.date} – ${sorted.at(-1)?.date}，有獎金表 ${withPrizes} 期`
    );
    if (dates.size !== draws.length) {
      problems++;
      console.log(`    ⚠️ 同一天有多期：${draws.length - dates.size} 筆`);
    }
    if (issues.size !== draws.length) {
      problems++;
      console.log(`    ⚠️ 期號重複：${draws.length - issues.size} 筆`);
    }
    if (badIssue.length) {
      problems++;
      console.log(`    ⚠️ 期號不是 9 碼：${badIssue.slice(0, 5).map((d) => d.issue)}`);
    }
  }

  //—— 3. 和資料庫既有紀錄比對 ——
  console.log("\n既有紀錄比對：");
  const existing = await Record.find({}).lean();
  const byKey = new Map();
  for (const type of ALL_TYPES)
    for (const d of fetched[type]) byKey.set(`${d.type}|${d.date}`, d);

  const unmatched = [];
  const numberMismatch = [];
  const issueChanged = [];
  const dateToNormalize = [];
  for (const doc of existing) {
    const date = normalizeDate(doc.date);
    if (date !== doc.date) dateToNormalize.push(doc);
    const src = byKey.get(`${doc.type}|${date}`);
    if (!src) {
      unmatched.push(doc);
      continue;
    }
    if (!sameNumbers(doc.number, src.number)) numberMismatch.push({ doc, src });
    if (doc.issue !== src.issue) issueChanged.push({ doc, src });
  }

  console.log(`  既有 ${existing.length} 筆`);
  console.log(`  日期需補零：${dateToNormalize.length} 筆`);
  console.log(`  期號會被校正：${issueChanged.length} 筆`);
  issueChanged
    .slice(0, 3)
    .forEach(({ doc, src }) =>
      console.log(`    例：type ${doc.type} ${doc.date} ${doc.issue} → ${src.issue}`)
    );
  const nonPadded = issueChanged.filter(
    ({ doc, src }) => doc.issue.slice(0, 3) + "0" + doc.issue.slice(3) !== src.issue
  );
  if (nonPadded.length) {
    problems++;
    console.log(`  ⚠️ 期號差異不是「少一個 0」：${nonPadded.length} 筆`);
    nonPadded
      .slice(0, 10)
      .forEach(({ doc, src }) =>
        console.log(`    type ${doc.type} ${doc.date} 資料庫 ${doc.issue} / 官方 ${src.issue}`)
      );
  }
  if (numberMismatch.length) {
    problems++;
    console.log(`  ⚠️ 號碼和官方不同：${numberMismatch.length} 筆`);
    numberMismatch
      .slice(0, 10)
      .forEach(({ doc, src }) =>
        console.log(`    type ${doc.type} ${doc.date} 資料庫 ${doc.number} / 官方 ${src.number}`)
      );
  }
  if (unmatched.length) {
    problems++;
    console.log(`  ⚠️ 年度頁找不到對應日期：${unmatched.length} 筆（不會刪除）`);
    unmatched
      .slice(0, 10)
      .forEach((d) => console.log(`    type ${d.type} ${d.date} ${d.issue}`));
  }

  const total = ALL_TYPES.reduce((n, t) => n + fetched[t].length, 0);
  console.log(`\n寫入後預計：約 ${total + unmatched.length} 筆`);

  if (!APPLY) {
    console.log(
      problems
        ? `\n有 ${problems} 類問題，請先確認再加 --apply。`
        : "\n沒有發現問題。確認後加 --apply 寫入。"
    );
    await mongoose.disconnect();
    return;
  }

  //—— 寫入 ——
  console.log("\n開始寫入…");

  for (const doc of dateToNormalize) {
    await Record.updateOne({ _id: doc._id }, { $set: { date: normalizeDate(doc.date) } });
  }
  console.log(`  日期補零：${dateToNormalize.length} 筆`);

  for (const type of ALL_TYPES) {
    const r = await upsertDraws(fetched[type]);
    console.log(`  type ${type}：新增 ${r.upserted}、更新 ${r.modified}`);
  }

  const newestDocs = await Newest.find({}).lean();
  for (const n of newestDocs) {
    const date = normalizeDate(n.date);
    const src = byKey.get(`${n.type}|${date}`);
    if (src && (src.issue !== n.issue || date !== n.date)) {
      await Newest.updateOne({ _id: n._id }, { $set: { issue: src.issue, date } });
      console.log(`  Newest type ${n.type}：${n.issue} → ${src.issue}`);
    }
  }

  await Record.syncIndexes();
  console.log("  索引已建立");

  console.log(`\n完成，目前共 ${await Record.countDocuments()} 筆`);
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error("執行失敗：", e);
  await mongoose.disconnect();
  process.exit(1);
});
