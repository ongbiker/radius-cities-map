export type CityRow = [name: string, country: string, admin: string, lat: number, lng: number, pop: number];
let cache: Promise<CityRow[]> | null = null;
export function loadCities(): Promise<CityRow[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/cities.json`).then((r) => {
    if (!r.ok) throw new Error('Could not load the cities dataset.');
    return r.json();
  }).catch((e) => { cache = null; throw e; });
  return cache;
}
