//財位投注站：從使用者位置出發，找指定方位上、範圍內的投注站
//  方位為 8 方位，各占 45 度（例：E 為 67.5°–112.5°）

const DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

//兩點距離（公尺）
function distanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

//從點 1 看點 2 的方位角（0 = 正北，順時針 0–360）
function bearing(lat1, lng1, lat2, lng2) {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const directionOf = (deg) => DIRECTIONS[Math.round(deg / 45) % 8];

//查詢範圍的經緯度外框（給資料庫先粗篩）
function boundingBox(lat, lng, radiusMeters) {
  const dLat = toDeg(radiusMeters / EARTH_RADIUS_M);
  const dLng = toDeg(radiusMeters / (EARTH_RADIUS_M * Math.cos(toRad(lat))));
  return {
    latitude: { $gte: lat - dLat, $lte: lat + dLat },
    longitude: { $gte: lng - dLng, $lte: lng + dLng },
  };
}

/**
 * @param {Array} stores  投注站（含 latitude / longitude）
 * @param {object} opt  { latitude, longitude, direction?, radiusMeters, limit }
 *   direction 不帶時不篩方位
 * @returns 依距離由近到遠，附 distance（公尺，整數）與 direction
 */
function filterStores(stores, { latitude, longitude, direction, radiusMeters, limit }) {
  return stores
    .map((s) => {
      const distance = distanceMeters(latitude, longitude, s.latitude, s.longitude);
      return {
        name: s.name,
        location: s.location,
        latitude: s.latitude,
        longitude: s.longitude,
        winTime: s.winTime,
        distance: Math.round(distance),
        direction: directionOf(bearing(latitude, longitude, s.latitude, s.longitude)),
      };
    })
    .filter((s) => s.distance <= radiusMeters)
    .filter((s) => !direction || s.direction === direction)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}

module.exports = {
  DIRECTIONS,
  distanceMeters,
  bearing,
  directionOf,
  boundingBox,
  filterStores,
};
