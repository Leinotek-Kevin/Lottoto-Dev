//把一個資料庫的所有 collection（含索引）複製到另一個資料庫
//  只讀來源、只寫目標；目標已有資料時拒絕執行，避免覆蓋
//
//  用法：
//    node scripts/copy-database.js <來源資料庫> <目標資料庫>
//    node scripts/copy-database.js lottoto lottoto-dev
//
//  連線使用 .env 的 MONGODB_CONNECTION（同一個 cluster）

require("dotenv").config();
const mongoose = require("mongoose");

const [sourceName, targetName] = process.argv.slice(2);

(async () => {
  if (!sourceName || !targetName || sourceName === targetName) {
    throw new Error("請指定不同的來源與目標資料庫");
  }

  await mongoose.connect(process.env.MONGODB_CONNECTION.trim(), {
    autoIndex: false,
  });
  const client = mongoose.connection.getClient();
  const source = client.db(sourceName);
  const target = client.db(targetName);

  const existing = await target.listCollections().toArray();
  if (existing.length > 0) {
    throw new Error(
      `目標資料庫 ${targetName} 已經有 ${existing.length} 個 collection，為避免覆蓋已停止`
    );
  }

  const collections = await source.listCollections({ type: "collection" }).toArray();
  for (const { name } of collections) {
    const docs = await source.collection(name).find({}).toArray();
    if (docs.length > 0) {
      await target.collection(name).insertMany(docs, { ordered: true });
    } else {
      await target.createCollection(name);
    }

    //複製索引（_id 索引會自動建立）
    const indexes = (await source.collection(name).indexes()).filter(
      (i) => i.name !== "_id_"
    );
    for (const { key, name: indexName, v, ns, background, ...options } of indexes) {
      await target.collection(name).createIndex(key, { name: indexName, ...options });
    }

    const copied = await target.collection(name).countDocuments();
    console.log(
      `${name}：${docs.length} → ${copied} 筆，索引 ${indexes.length} 個${
        copied === docs.length ? "" : " ⚠️ 筆數不符"
      }`
    );
  }

  await mongoose.disconnect();
  console.log(`完成：${sourceName} → ${targetName}`);
})().catch(async (e) => {
  console.error("複製失敗：", e.message);
  await mongoose.disconnect();
  process.exit(1);
});
