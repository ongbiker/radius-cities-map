import { bbox, distanceM } from '../geo/haversine';
import type { CityRow } from './loadCities';

export interface Place { name: string; admin: string; country: string; lat: number; lng: number; pop: number; distM: number }
export interface Found { places: Place[]; total: number }

export function findInRadius(rows: CityRow[], c: { lat: number; lng: number; radiusM: number }, opts: { minPop: number; limit: number }): Found {
  const b = bbox(c.lat, c.lng, c.radiusM);
  const lngOk = (lng: number) => {
    if (b.allLng) return true;
    for (const shift of [-360, 0, 360]) if (lng + shift >= b.minLng && lng + shift <= b.maxLng) return true;
    return false;
  };
  const hits: Place[] = [];
  for (const [name, country, admin, lat, lng, pop] of rows) {
    if (pop < opts.minPop || lat < b.minLat || lat > b.maxLat || !lngOk(lng)) continue;
    const distM = distanceM(c.lat, c.lng, lat, lng);
    if (distM <= c.radiusM) hits.push({ name, admin, country, lat, lng, pop, distM });
  }
  hits.sort((a, z) => a.distM - z.distM);
  return { places: hits.slice(0, opts.limit), total: hits.length };
}
