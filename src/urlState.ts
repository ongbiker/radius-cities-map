import type { Unit } from './geo/units';
import type { State } from './state';

const num = (v: string | undefined) => (v === undefined || v === '' ? NaN : Number(v));

/** ?c=lat,lng,radiusM~lat,lng,radiusM&u=km&p=15000 */
export function encode(s: Pick<State, 'circles' | 'unit' | 'minPop'>): string {
  const q = new URLSearchParams();
  if (s.circles.length) q.set('c', s.circles.map((c) => `${+c.lat.toFixed(5)},${+c.lng.toFixed(5)},${Math.round(c.radiusM)}`).join('~'));
  q.set('u', s.unit); q.set('p', String(s.minPop));
  return q.toString();
}

export interface Decoded { circles: { lat: number; lng: number; radiusM: number }[]; unit?: Unit; minPop?: number }
export function decode(search: string): Decoded {
  const q = new URLSearchParams(search), out: Decoded = { circles: [] };
  for (const part of (q.get('c') ?? '').split('~').slice(0, 50)) {
    const [lat, lng, r] = part.split(',').map((x) => num(x));
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && r > 0 && r <= 20_000_000) out.circles.push({ lat, lng, radiusM: r });
  }
  const u = q.get('u'); if (u === 'km' || u === 'mi' || u === 'm' || u === 'ft') out.unit = u;
  const p = num(q.get('p') ?? undefined); if ([0, 1000, 5000, 15000].includes(p)) out.minPop = p;
  return out;
}
