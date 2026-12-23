//—— 星座運勢排程 ——
//  Heroku Scheduler：每小時 :10 執行
//  12 個星座都已經是今天的資料 → 直接結束；否則抓一次
//  PChome 不論幾點發布當天內容，最多一小時內就會抓到；單次失敗也會在下個小時自動重試

const { runJob } = require("./run-job");
const Fortune = require("../models").fortune;
const fortuneCrawer = require("../crawer/fortune-crawer");

const SIGN_COUNT = 12;

runJob("星座運勢", async () => {
  const today = fortuneCrawer.getTaiwanDate();
  const updated = await Fortune.countDocuments({ recordDate: today });

  if (updated >= SIGN_COUNT) {
    console.log(`星座運勢：${today} 已全部更新，不需抓取`);
    return;
  }

  console.log(`星座運勢：${today} 已更新 ${updated}/${SIGN_COUNT}，開始抓取`);
  await fortuneCrawer();

  const after = await Fortune.countDocuments({ recordDate: today });
  console.log(
    after >= SIGN_COUNT
      ? `星座運勢：${today} 抓取完成`
      : `星座運勢：${today} 只更新 ${after}/${SIGN_COUNT}（來源可能尚未發布），下個小時再試`
  );
});
