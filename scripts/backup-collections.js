//備份指定 collection 成 JSON（只讀，不會改動資料庫）
//
//  用法：
//    node scripts/backup-collections.js <輸出資料夾> [collection...]
//    node scripts/backup-collections.js ~/Desktop/lottoto-backups records newests
//
//  不指定 collection 時備份 records、newests
//  輸出檔名：<collection>-<YYYYMMDD-HHmmss>.json（EJSON，可保留 ObjectId 等型別供還原）

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { EJSON } = require("bson");

const [outDir, ...names] = process.argv.slice(2);
if (!outDir) {
  console.error("請指定輸出資料夾");
  process.exit(1);
}
const collections = names.length ? names : ["records", "newests"];

const stamp = new Date()
  .toLocaleString("sv-SE", { timeZone: "Asia/Taipei" })
  .replace(/[-:]/g, "")
  .replace(" ", "-");

(async () => {
  await mongoose.connect(process.env.MONGODB_CONNECTION.trim(), {
    autoIndex: false,
  });
  fs.mkdirSync(outDir, { recursive: true });

  for (const name of collections) {
    const docs = await mongoose.connection.db.collection(name).find({}).toArray();
    const file = path.join(outDir, `${name}-${stamp}.json`);
    fs.writeFileSync(file, EJSON.stringify(docs, null, 2, { relaxed: false }));
    console.log(`${name}：${docs.length} 筆 → ${file}`);
  }

  await mongoose.disconnect();
})().catch(async (e) => {
  console.error("備份失敗：", e.message);
  await mongoose.disconnect();
  process.exit(1);
});
