export interface GeoResult { lat: number; lng: number; label: string }
let last = 0;
/** Up to `limit` matches. Called only on submit (the public Nominatim service forbids search-as-you-type). */
export async function searchPlaces(q: string, limit = 5): Promise<GeoResult[]> {
  const wait = 1100 - (Date.now() - last);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=${limit}&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Place search failed. Try again in a moment.');
  const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!data.length) throw new Error(`No place found for "${q}".`);
  return data.map((d) => ({ lat: +d.lat, lng: +d.lon, label: d.display_name }));
}
