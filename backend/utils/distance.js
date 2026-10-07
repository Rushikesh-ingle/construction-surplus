// utils/distance.js
/**
 * Returns the Haversine distance calculation SQL snippet.
 * @param {number} lat - latitude in degrees
 * @param {number} lon - longitude in degrees
 * @returns {string} SQL expression that calculates distance in km.
 */
function haversineSQL(lat, lon) {
  // Earth radius in km = 6371
  return `
    (6371 * ACOS(
      COS(RADIANS(${lat})) * COS(RADIANS(l.latitude)) *
      COS(RADIANS(l.longitude) - RADIANS(${lon})) +
      SIN(RADIANS(${lat})) * SIN(RADIANS(l.latitude))
    ))`;
}
module.exports = { haversineSQL };
