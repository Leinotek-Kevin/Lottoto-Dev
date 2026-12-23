const mongoose = require("mongoose");
const { Schema } = mongoose;

//製作最新開獎資訊 Schema
const recordSchema = new Schema({
  //彩券類型
  type: {
    type: Number,
    //0:大樂透 1:威力彩 2:今彩539 5:三星彩 6:四星彩
    enum: [0, 1, 2, 5, 6],
    required: true,
  },

  //期數
  issue: {
    type: String,
    required: true,
  },

  //開獎號碼
  number: {
    type: String,
    required: true,
  },

  //特別號碼
  specialNumber: {
    type: String,
    default: "",
    required: false,
  },

  //開獎日期
  date: {
    type: String,
    required: true,
  },

  //累積頭獎金額（大樂透 / 威力彩，最新開獎爬蟲寫入）
  prizeAmount: {
    type: String,
    default: "",
    required: false,
  },

  //各獎項中獎注數與每注獎金（大樂透 / 威力彩 / 今彩539；三、四星彩為空陣列）
  //  [{ name: "頭獎", winners: 1, amount: 100000000 }, ...]
  prizes: {
    type: [
      {
        _id: false,
        name: String,
        winners: Number,
        amount: Number,
      },
    ],
    default: [],
  },

  //更新時間
  updateTime: {
    type: Number,
    default: Date.now,
  },
});
// 查詢用索引（依期號排序）
recordSchema.index({ type: 1, issue: -1 });

// 唯一索引：同一彩種同一天只有一期，爬蟲以此 upsert 防止重複
recordSchema.index({ type: 1, date: 1 }, { unique: true });

// 添加唯一索引
// recordSchema.index({ type: 1 }, { unique: true });

//隱藏 _id,__v
recordSchema.set("toJSON", {
  transform: (doc, ret, options) => {
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Record", recordSchema);
