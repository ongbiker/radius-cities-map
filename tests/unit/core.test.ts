import { describe, it, expect } from 'vitest';
import { distanceM, bbox } from '../../src/geo/haversine';
import { findInRadius } from '../../src/cities/findInRadius';
import { toMeters, fromMeters } from '../../src/geo/units';

const rows: any[] = [
  ['Bangkok', 'TH', '40', 13.75, 100.5167, 5104476],
  ['Nonthaburi', 'TH', '13', 13.8591, 100.5217, 270609],
  ['Ayutthaya', 'TH', '01', 14.3532, 100.5689, 52000],
  ['Chiang Mai', 'TH', '02', 18.7904, 98.9847, 127000],
  ['Fiji East', 'FJ', '', -16.5, 179.9, 20000],
  ['Fiji West', 'FJ', '', -16.5, -179.9, 20000],
];
describe('geo', () => {
  it('haversine London-Paris ~344km', () => expect(distanceM(51.5074, -0.1278, 48.8566, 2.3522) / 1000).toBeCloseTo(343.5, 0));
  it('unit round trip', () => expect(fromMeters(toMeters(10, 'mi'), 'mi')).toBeCloseTo(10));
});
describe('findInRadius', () => {
  const c = { lat: 13.75, lng: 100.5167, radiusM: 100_000 };
  it('finds nearby sorted by distance', () => {
    const r = findInRadius(rows, c, { minPop: 0, limit: 10 });
    expect(r.places.map((p) => p.name)).toEqual(['Bangkok', 'Nonthaburi', 'Ayutthaya']);
  });
  it('respects min population', () => expect(findInRadius(rows, c, { minPop: 100000, limit: 10 }).total).toBe(2));
  it('limit keeps nearest but reports total', () => { const r = findInRadius(rows, c, { minPop: 0, limit: 1 }); expect(r.places).toHaveLength(1); expect(r.total).toBe(3); });
  it('wraps the antimeridian', () => {
    const r = findInRadius(rows, { lat: -16.5, lng: 179.95, radiusM: 50_000 }, { minPop: 0, limit: 10 });
    expect(r.places.map((p) => p.name).sort()).toEqual(['Fiji East', 'Fiji West']);
  });
});

import { geodesicCircle } from '../../src/geo/geodesicCircle';
import { encode, decode } from '../../src/urlState';
describe('geodesicCircle', () => {
  const dist = (lat: number, lng: number, r: number) => geodesicCircle(lat, lng, r).map(([a, b]) => distanceM(lat, lng, a, b));
  it('every point is radius away (small)', () => dist(13.7, 100.5, 50_000).forEach((d) => expect(d).toBeCloseTo(50_000, -1)));
  it('every point is radius away (7367 km)', () => dist(13.7, 100.5, 7_367_000).forEach((d) => expect(Math.abs(d - 7_367_000)).toBeLessThan(1500)));
  it('is continuous across the antimeridian', () => {
    const p = geodesicCircle(-16.5, 179.9, 500_000);
    for (let i = 1; i < p.length; i++) expect(Math.abs(p[i][1] - p[i - 1][1])).toBeLessThan(30);
  });
  it('polar circle closes along the map edge', () => {
    const p = geodesicCircle(80, 0, 1_500_000);
    expect(p.at(-1)![0]).toBe(85);
  });
});
describe('urlState', () => {
  it('round trips', () => {
    const q = encode({ circles: [{ id: 1, lat: 13.71982, lng: 100.53956, radiusM: 50000 }], unit: 'mi', minPop: 5000, ringOnly: true, ringPct: 0.5 });
    expect(decode(q)).toEqual({ circles: [{ lat: 13.71982, lng: 100.53956, radiusM: 50000 }], unit: 'mi', minPop: 5000, ringPct: 0.5 });
    expect(decode(encode({ circles: [], unit: 'km', minPop: 0, ringOnly: false, ringPct: 1 })).ringPct).toBeUndefined();
  });
  it('rejects junk', () => expect(decode('c=999,0,5~1,2,-3~x,y,z&u=zz&p=7').circles).toEqual([]));
});

import { circleStats } from '../../src/geo/stats';
describe('units + stats', () => {
  it('m and ft', () => { expect(toMeters(1, 'ft')).toBeCloseTo(0.3048); expect(fromMeters(500, 'm')).toBe(500); });
  it('small circle matches planar formulas', () => {
    const s = circleStats(1000);
    expect(s.circumferenceKm).toBeCloseTo(2 * Math.PI, 3);
    expect(s.areaKm2).toBeCloseTo(Math.PI, 2);
    expect(s.areaAcres).toBeCloseTo(776.3, 0);
  });
  it('half-earth radius circle covers a hemisphere', () => expect(circleStats(Math.PI / 2 * 6371008.8).areaKm2).toBeCloseTo(255_000_000, -6));
});

describe('edge (ring) mode', () => {
  const rowsR: any[] = [
    ['Bangkok', 'TH', '', 13.75, 100.5167, 5104476],
    ['Nonthaburi', 'TH', '', 13.8591, 100.5217, 270609],
    ['Melbourne', 'AU', '', -37.814, 144.9633, 4246375],
    ['Odessa', 'UA', '', 46.4775, 30.7326, 1001558],
    ['Sydney', 'AU', '', -33.8688, 151.2093, 4627345],
  ];
  const c = { lat: 13.719823, lng: 100.539564, radiusM: 7_367_000 };
  it('keeps only places within the band, closest to the edge first', () => {
    const band = c.radiusM * 0.005;
    const r = findInRadius(rowsR, c, { minPop: 0, limit: 10, bandM: band });
    const names = r.places.map((p) => p.name);
    expect(names).toContain('Melbourne'); expect(names).toContain('Odessa');
    expect(names).not.toContain('Bangkok'); expect(names).not.toContain('Nonthaburi'); expect(names).not.toContain('Sydney');
    r.places.forEach((p) => expect(p.offM).toBeLessThanOrEqual(band));
    for (let i = 1; i < r.places.length; i++) expect(r.places[i].offM).toBeGreaterThanOrEqual(r.places[i - 1].offM);
  });
  it('a narrower band can exclude a city that a wider one includes', () => {
    const wide = findInRadius(rowsR, c, { minPop: 0, limit: 10, bandM: 100_000 }).total;
    const none = findInRadius(rowsR, c, { minPop: 0, limit: 10, bandM: 100 }).total;
    expect(wide).toBeGreaterThanOrEqual(none);
  });
  it('without bandM behaviour is unchanged (inside the circle)', () => {
    expect(findInRadius(rowsR, c, { minPop: 0, limit: 10 }).places.map((p) => p.name)).toContain('Bangkok');
  });
});

describe('bbox regression (large circles)', () => {
  it('normal mode finds Odessa inside a 7367 km circle around Bangkok', () => {
    const r = findInRadius([['Odessa', 'UA', '', 46.4775, 30.7326, 1001558]] as any, { lat: 13.719823, lng: 100.539564, radiusM: 7_367_000 }, { minPop: 0, limit: 10 });
    expect(r.total).toBe(1);
  });
  it('bbox contains every point on the circle, for several centers and radii', () => {
    for (const [lat, lng] of [[13.7, 100.5], [60, 10], [-33, 151], [0, 0], [45, 179]])
      for (const r of [50_000, 1_000_000, 4_000_000, 7_367_000, 12_000_000]) {
        const b = bbox(lat, lng, r);
        for (const [pl, pg] of geodesicCircle(lat, lng, r, 360)) {
          expect(pl).toBeGreaterThanOrEqual(b.minLat - 1e-6); expect(pl).toBeLessThanOrEqual(b.maxLat + 1e-6);
          if (!b.allLng) { const ok = [-360, 0, 360].some((sh) => pg + sh >= b.minLng - 1e-6 && pg + sh <= b.maxLng + 1e-6); expect(ok).toBe(true); }
        }
      }
  });
});
