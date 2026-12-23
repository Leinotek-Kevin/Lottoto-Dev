//—— 最新開獎排程 ——
//  Heroku Scheduler：每天 12:30 UTC（台灣 20:30）執行
//  Scheduler 最短只能每 10 分鐘／每小時／每天，無法設定「20:30–21:30 每 10 分鐘」，
//  所以由腳本自己在一小時內每 10 分鐘抓一次；最後同步今年的歷史紀錄（補各獎項獎金、校正期號），
//  做完即結束程式

const { runJob, sleep } = require("./run-job");
const newestCrawer = require("../crawer/newest-crawer");
const syncCurrentYearRecords = require("../crawer/record-crawer");

const ROUNDS = 6; //20:30、20:40 … 21:20
const INTERVAL_MS = 10 * 60 * 1000;

runJob("最新開獎", async () => {
  for (let round = 1; round <= ROUNDS; round++) {
    console.log(`最新開獎：第 ${round}/${ROUNDS} 次抓取`);
    await newestCrawer();
    if (round < ROUNDS) await sleep(INTERVAL_MS);
  }

  console.log("最新開獎：同步今年歷史紀錄");
  await syncCurrentYearRecords();
});
