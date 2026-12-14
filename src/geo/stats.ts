const R = 6371008.8;
/** Spherical circle (same model as the map and the city search). */
export function circleStats(radiusM: number) {
  const a = Math.min(radiusM / R, Math.PI);
  const circumferenceM = 2 * Math.PI * R * Math.sin(a);
  const areaM2 = 2 * Math.PI * R * R * (1 - Math.cos(a));
  return {
    circumferenceKm: circumferenceM / 1000,
    circumferenceMi: circumferenceM / 1609.344,
    areaKm2: areaM2 / 1e6,
    areaMi2: areaM2 / 2589988.110336,
    areaAcres: areaM2 / 4046.8564224,
  };
}
