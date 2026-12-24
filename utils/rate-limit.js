//防濫用：依來源 IP 限制每分鐘的請求次數
//  用在不需登入、但要即時計算或查資料庫的 API（今日財運、買前健檢、財位投注站）
//  每支 API 各自計數；超過回 429
//  計數存在記憶體：重啟會歸零；多個 dyno 時各自計算（目前只有 1 個 dyno）
//  RATE_LIMIT_PER_MINUTE 可在環境變數調整，預設 60
//  （台灣行動網路常多人共用一個 IP，上限不宜設太低）
const { rateLimit } = require("express-rate-limit");

const PER_MINUTE = Number(process.env.RATE_LIMIT_PER_MINUTE) || 60;

function createLimiter(name) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit: PER_MINUTE,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next, options) => {
      console.log(`${name} 請求過於頻繁，已暫時擋下`);
      res.status(options.statusCode).send({
        status: false,
        message: "請求太頻繁，請稍後再試",
      });
    },
  });
}

module.exports = { createLimiter, PER_MINUTE };
