//—— 複製自 aAibo（YuanChen）config/bazi-enum.js @ 2782ef0，請勿在此修改演算法；要改時兩邊同步 ——
//八字相關的純常數表（零依賴）— 計算邏輯在 utils/bazi-calculator.js

//十天干
const GAN_LIST = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

//十二地支
const ZHI_LIST = [
  "子",
  "丑",
  "寅",
  "卯",
  "辰",
  "巳",
  "午",
  "未",
  "申",
  "酉",
  "戌",
  "亥",
];

//五行順序（生剋計算依賴此順序：next = 我生、+2 = 我剋、+3 = 剋我、+4 = 生我）
const WU_XING_ORDER = ["木", "火", "土", "金", "水"];

//十天干 + 十二地支 的五行/陰陽屬性（生剋十神判定皆從此表派生）
const WU_XING_ATTR = {
  //十天干
  甲: { wuxing: "木", polar: "+" },
  乙: { wuxing: "木", polar: "-" },
  丙: { wuxing: "火", polar: "+" },
  丁: { wuxing: "火", polar: "-" },
  戊: { wuxing: "土", polar: "+" },
  己: { wuxing: "土", polar: "-" },
  庚: { wuxing: "金", polar: "+" },
  辛: { wuxing: "金", polar: "-" },
  壬: { wuxing: "水", polar: "+" },
  癸: { wuxing: "水", polar: "-" },
  //十二地支
  寅: { wuxing: "木", polar: "+" },
  卯: { wuxing: "木", polar: "-" },
  巳: { wuxing: "火", polar: "-" },
  午: { wuxing: "火", polar: "+" },
  申: { wuxing: "金", polar: "+" },
  酉: { wuxing: "金", polar: "-" },
  亥: { wuxing: "水", polar: "-" },
  子: { wuxing: "水", polar: "+" },
  辰: { wuxing: "土", polar: "+" },
  戌: { wuxing: "土", polar: "+" },
  丑: { wuxing: "土", polar: "-" },
  未: { wuxing: "土", polar: "-" },
};

//身強身弱對照表（日主 × 月支）
const SHEN_QIANG_TABLE = {
  甲: {
    寅: "強",
    卯: "強",
    辰: "強",
    巳: "弱",
    午: "弱",
    未: "弱",
    申: "弱",
    酉: "弱",
    戌: "弱",
    亥: "強",
    子: "強",
    丑: "強",
  },
  乙: {
    寅: "強",
    卯: "強",
    辰: "強",
    巳: "弱",
    午: "弱",
    未: "弱",
    申: "弱",
    酉: "弱",
    戌: "弱",
    亥: "強",
    子: "強",
    丑: "強",
  },
  丙: {
    寅: "強",
    卯: "強",
    辰: "強",
    巳: "強",
    午: "強",
    未: "強",
    申: "弱",
    酉: "弱",
    戌: "弱",
    亥: "弱",
    子: "弱",
    丑: "弱",
  },
  丁: {
    寅: "強",
    卯: "強",
    辰: "強",
    巳: "強",
    午: "強",
    未: "強",
    申: "弱",
    酉: "弱",
    戌: "弱",
    亥: "弱",
    子: "弱",
    丑: "弱",
  },
  戊: {
    寅: "弱",
    卯: "弱",
    辰: "弱",
    巳: "強",
    午: "強",
    未: "強",
    申: "弱",
    酉: "弱",
    戌: "弱",
    亥: "弱",
    子: "弱",
    丑: "弱",
  },
  己: {
    寅: "弱",
    卯: "弱",
    辰: "弱",
    巳: "強",
    午: "強",
    未: "強",
    申: "弱",
    酉: "弱",
    戌: "弱",
    亥: "弱",
    子: "弱",
    丑: "弱",
  },
  庚: {
    寅: "弱",
    卯: "弱",
    辰: "弱",
    巳: "弱",
    午: "弱",
    未: "弱",
    申: "強",
    酉: "強",
    戌: "強",
    亥: "弱",
    子: "弱",
    丑: "弱",
  },
  辛: {
    寅: "弱",
    卯: "弱",
    辰: "弱",
    巳: "弱",
    午: "弱",
    未: "弱",
    申: "強",
    酉: "強",
    戌: "強",
    亥: "弱",
    子: "弱",
    丑: "弱",
  },
  壬: {
    寅: "弱",
    卯: "弱",
    辰: "弱",
    巳: "弱",
    午: "弱",
    未: "弱",
    申: "強",
    酉: "強",
    戌: "強",
    亥: "強",
    子: "強",
    丑: "強",
  },
  癸: {
    寅: "弱",
    卯: "弱",
    辰: "弱",
    巳: "弱",
    午: "弱",
    未: "弱",
    申: "強",
    酉: "強",
    戌: "強",
    亥: "強",
    子: "強",
    丑: "強",
  },
};

//天干五合對照
const TIAN_GAN_HE_PAIRS = [
  { gans: ["甲", "己"], name: "甲己" },
  { gans: ["乙", "庚"], name: "乙庚" },
  { gans: ["丙", "辛"], name: "丙辛" },
  { gans: ["丁", "壬"], name: "丁壬" },
  { gans: ["戊", "癸"], name: "戊癸" },
];

//地支關係對照（六合、半三合、六衝、六害）
const DI_ZHI_RELATIONS = [
  //六合
  { type: "liuHe", zhis: ["子", "丑"], name: "子丑合" },
  { type: "liuHe", zhis: ["寅", "亥"], name: "寅亥合" },
  { type: "liuHe", zhis: ["卯", "戌"], name: "卯戌合" },
  { type: "liuHe", zhis: ["辰", "酉"], name: "辰酉合" },
  { type: "liuHe", zhis: ["巳", "申"], name: "巳申合" },
  { type: "liuHe", zhis: ["午", "未"], name: "午未合" },
  //半三合：申子辰（水局）
  { type: "banSanHe", zhis: ["申", "子"], name: "申子半三合", bureau: "申子辰" },
  { type: "banSanHe", zhis: ["子", "辰"], name: "子辰半三合", bureau: "申子辰" },
  { type: "banSanHe", zhis: ["申", "辰"], name: "申辰半三合", bureau: "申子辰" },
  //半三合：亥卯未（木局）
  { type: "banSanHe", zhis: ["亥", "卯"], name: "亥卯半三合", bureau: "亥卯未" },
  { type: "banSanHe", zhis: ["卯", "未"], name: "卯未半三合", bureau: "亥卯未" },
  { type: "banSanHe", zhis: ["亥", "未"], name: "亥未半三合", bureau: "亥卯未" },
  //半三合：寅午戌（火局）
  { type: "banSanHe", zhis: ["寅", "午"], name: "寅午半三合", bureau: "寅午戌" },
  { type: "banSanHe", zhis: ["午", "戌"], name: "午戌半三合", bureau: "寅午戌" },
  { type: "banSanHe", zhis: ["寅", "戌"], name: "寅戌半三合", bureau: "寅午戌" },
  //半三合：巳酉丑（金局）
  { type: "banSanHe", zhis: ["巳", "酉"], name: "巳酉半三合", bureau: "巳酉丑" },
  { type: "banSanHe", zhis: ["酉", "丑"], name: "酉丑半三合", bureau: "巳酉丑" },
  { type: "banSanHe", zhis: ["巳", "丑"], name: "巳丑半三合", bureau: "巳酉丑" },
  //六衝
  { type: "liuChong", zhis: ["子", "午"], name: "子午沖" },
  { type: "liuChong", zhis: ["丑", "未"], name: "丑未沖" },
  { type: "liuChong", zhis: ["寅", "申"], name: "寅申沖" },
  { type: "liuChong", zhis: ["卯", "酉"], name: "卯酉沖" },
  { type: "liuChong", zhis: ["辰", "戌"], name: "辰戌沖" },
  { type: "liuChong", zhis: ["巳", "亥"], name: "巳亥沖" },
  //六害
  { type: "liuHai", zhis: ["子", "未"], name: "子未害" },
  { type: "liuHai", zhis: ["丑", "午"], name: "丑午害" },
  { type: "liuHai", zhis: ["寅", "巳"], name: "寅巳害" },
  { type: "liuHai", zhis: ["卯", "辰"], name: "卯辰害" },
  { type: "liuHai", zhis: ["申", "亥"], name: "申亥害" },
  { type: "liuHai", zhis: ["酉", "戌"], name: "酉戌害" },
];

//三合局對照（三支齊全才成立）
const SAN_HE_BUREAUS = [
  { zhis: ["申", "子", "辰"], bureau: "申子辰", element: "水" },
  { zhis: ["亥", "卯", "未"], bureau: "亥卯未", element: "木" },
  { zhis: ["寅", "午", "戌"], bureau: "寅午戌", element: "火" },
  { zhis: ["巳", "酉", "丑"], bureau: "巳酉丑", element: "金" },
];

//地支三刑對照（無禮、無恩、恃勢）— 自刑由 bazi-calculator 的 anaDiZhiAspects 內部單獨處理
const DI_ZHI_XING_PAIRS = [
  //無禮之刑：子卯
  { type: "wuLi", zhis: ["子", "卯"], name: "子卯刑" },
  //無恩之刑：寅巳申
  { type: "wuEn", zhis: ["寅", "巳"], name: "寅巳刑" },
  { type: "wuEn", zhis: ["巳", "申"], name: "巳申刑" },
  { type: "wuEn", zhis: ["申", "寅"], name: "申寅刑" },
  //恃勢之刑：丑戌未
  { type: "shiShi", zhis: ["丑", "戌"], name: "丑戌刑" },
  { type: "shiShi", zhis: ["戌", "未"], name: "戌未刑" },
  { type: "shiShi", zhis: ["未", "丑"], name: "未丑刑" },
];

//自刑成立地支（本專案定義：四柱地支只要出現 辰/亥/午/酉 任一個即成立）
const SELF_PUNISHMENT_ZHIS = ["辰", "亥", "午", "酉"];

//時辰 sign 對照（出生時間輸入用）
const timeSignMap = [
  { sign: 0, zhi: "早子", range: "00:00-00:59", clockTime: "00:30" },
  { sign: 1, zhi: "丑", range: "01:00-03:00", clockTime: "02:01" },
  { sign: 2, zhi: "寅", range: "03:00-05:00", clockTime: "04:01" },
  { sign: 3, zhi: "卯", range: "05:00-07:00", clockTime: "06:01" },
  { sign: 4, zhi: "辰", range: "07:00-09:00", clockTime: "08:01" },
  { sign: 5, zhi: "巳", range: "09:00-11:00", clockTime: "10:01" },
  { sign: 6, zhi: "午", range: "11:00-13:00", clockTime: "12:01" },
  { sign: 7, zhi: "未", range: "13:00-15:00", clockTime: "14:01" },
  { sign: 8, zhi: "申", range: "15:00-17:00", clockTime: "16:01" },
  { sign: 9, zhi: "酉", range: "17:00-19:00", clockTime: "18:01" },
  { sign: 10, zhi: "戌", range: "19:00-21:00", clockTime: "20:01" },
  { sign: 11, zhi: "亥", range: "21:00-23:00", clockTime: "22:01" },
  { sign: 12, zhi: "晚子", range: "23:00-23:59", clockTime: "23:30" },
];

module.exports = {
  GAN_LIST,
  ZHI_LIST,
  WU_XING_ORDER,
  WU_XING_ATTR,
  SHEN_QIANG_TABLE,
  TIAN_GAN_HE_PAIRS,
  DI_ZHI_RELATIONS,
  SAN_HE_BUREAUS,
  DI_ZHI_XING_PAIRS,
  SELF_PUNISHMENT_ZHIS,
  timeSignMap,
};
