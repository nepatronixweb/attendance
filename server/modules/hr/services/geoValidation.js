/** Haversine distance in meters between two WGS84 points. */
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δφ = toRad(lat2 - lat1);
  const Δλ = toRad(lng2 - lng1);
  const a =
    Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/** True when employee has a usable office geofence (lat, lng, positive radius). */
export function hasOfficeGeo(emp) {
  const olat = emp?.officeLat;
  const olng = emp?.officeLng;
  const radius = Number(emp?.officeRadiusMeters);
  if (olat == null || olng == null) return false;
  if (!Number.isFinite(Number(olat)) || !Number.isFinite(Number(olng))) return false;
  return Number.isFinite(radius) && radius > 0;
}

/**
 * If employee has office geo + radius, check-in must be within radius (meters).
 * Missing lat/lng/radius on employee → no geo restriction (returns true).
 */
export function isWithinOfficeGeo(emp, lat, lng) {
  if (!hasOfficeGeo(emp)) return true;
  const olat = emp.officeLat;
  const olng = emp.officeLng;
  const radius = emp.officeRadiusMeters;
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return false;
  return distanceMeters(olat, olng, la, ln) <= radius;
}
