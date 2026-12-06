// utils/distance.js
/**
 * Returns the Haversine distance calculation SQL snippet in km.
 * Expects 3 parameters when using '?' placeholders: (lat, lon, lat).
 */
function haversineSQL(latExpr = '?', lonExpr = '?', latExpr2 = latExpr) {
  return `
    (6371 * ACOS(LEAST(1.0, GREATEST(-1.0,
      COS(RADIANS(${latExpr})) * COS(RADIANS(l.latitude)) *
      COS(RADIANS(l.longitude) - RADIANS(${lonExpr})) +
      SIN(RADIANS(${latExpr2})) * SIN(RADIANS(l.latitude))
    ))))`;
}

module.exports = { haversineSQL };
