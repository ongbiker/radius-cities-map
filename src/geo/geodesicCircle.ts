import { bbox } from './haversine';
const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;
const MAX_LAT = 85;

/** Points on a true geodesic circle (same sphere as the Haversine used for the city search).
 *  Longitudes are unwrapped so the ring is continuous across the antimeridian. */
export function geodesicCircle(lat: number, lng: number, radiusM: number, steps = 180): [number, number][] {
  const d = Math.min(radiusM / R, Math.PI - 1e-6), lat1 = rad(lat);
  const pts: [number, number][] = [];
  let prev = lng;
  for (let i = 0; i <= steps; i++) {
    const t = rad((i / steps) * 360);
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(t));
    let l2 = lng + deg(Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)));
    while (l2 - prev > 180) l2 -= 360;
    while (l2 - prev < -180) l2 += 360;
    prev = l2;
    pts.push([Math.max(-MAX_LAT, Math.min(MAX_LAT, deg(lat2))), l2]);
  }
  pts.pop(); // closed ring: last == first
  // Circle covers a pole: the ring does not close in longitude, so close it along the map edge.
  const sweep = pts.length ? prev - lng : 0;
  if (Math.abs(sweep) > 180 && bbox(lat, lng, radiusM).allLng) {
    const edge = lat >= 0 ? MAX_LAT : -MAX_LAT, first = pts[0][1], last = pts[pts.length - 1][1];
    pts.push([edge, last], [edge, first]);
  }
  return pts;
}

/** Point `distM` away from (lat,lng) along `bearingDeg` (great circle). */
export function destination(lat: number, lng: number, bearingDeg: number, distM: number): [number, number] {
  const d = distM / R, t = rad(bearingDeg), l1 = rad(lat);
  const l2 = Math.asin(Math.sin(l1) * Math.cos(d) + Math.cos(l1) * Math.sin(d) * Math.cos(t));
  const g2 = rad(lng) + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(l1), Math.cos(d) - Math.sin(l1) * Math.sin(l2));
  return [deg(l2), ((deg(g2) + 540) % 360) - 180];
}
