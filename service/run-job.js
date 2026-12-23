//—— 排程腳本的共用外殼 ——
//  Heroku Scheduler 以 `node ./service/xxx-service.js` 執行，每次都是新的一次性 dyno：
//  連線資料庫 → 執行工作 → 關閉連線並結束程式（否則連線會讓 dyno 一直開著）
//  「什麼時候執行」完全交給 Scheduler 決定，腳本內不再判斷時間，因此不受主機時區影響

require("dotenv").config();
const mongoose = require("mongoose");

async function runJob(name, job) {
  const startedAt = Date.now();
  let exitCode = 0;

  try {
    await mongoose.connect(process.env.MONGODB_CONNECTION.trim());
    console.log(`${name}：開始`);
    await job();
  } catch (e) {
    exitCode = 1;
    console.log(`${name}：失敗：${e.stack || e.message}`);
  } finally {
    await mongoose.disconnect().catch(() => {});
    console.log(`${name}：結束，耗時 ${Math.round((Date.now() - startedAt) / 1000)} 秒`);
    process.exit(exitCode);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = { runJob, sleep };
