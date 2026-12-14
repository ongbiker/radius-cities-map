export type Unit = 'km' | 'mi' | 'm' | 'ft';
export const UNITS: Unit[] = ['km', 'mi', 'm', 'ft'];
const M_PER: Record<Unit, number> = { km: 1000, mi: 1609.344, m: 1, ft: 0.3048 };
export const toMeters = (v: number, u: Unit) => v * M_PER[u];
export const fromMeters = (m: number, u: Unit) => m / M_PER[u];
export const MAX_RADIUS_KM = 20000;
export function formatDistance(m: number, u: Unit): string {
  const v = fromMeters(m, u);
  return `${v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)} ${u}`;
}
