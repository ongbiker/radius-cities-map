const R = 6371008.8; // mean earth radius, metres
const rad = (d: number) => (d * Math.PI) / 180;
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Bounding box that contains the circle; lng range may exceed [-180,180] (caller handles wrap). */
export function bbox(lat: number, lng: number, radiusM: number) {
  const d = Math.min(radiusM / R, Math.PI);          // angular radius (radians)
  const dLat = d * (180 / Math.PI);
  const cosLat = Math.cos(rad(lat));
  // A spherical cap that does not contain a pole reaches asin(sin d / cos lat) sideways; the flat
  // approximation d / cos lat underestimates this for large circles and would drop edge cities.
  const polar = Math.abs(lat) + dLat >= 90 || cosLat < 1e-6 || Math.sin(d) >= cosLat;
  const dLng = polar ? 180 : (Math.asin(Math.sin(d) / cosLat) * 180) / Math.PI;
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng, allLng: polar || dLng >= 180 };
}
