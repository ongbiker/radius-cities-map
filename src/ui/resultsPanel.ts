import type { Place } from '../cities/findInRadius';
import { formatDistance, fromMeters, type Unit } from '../geo/units';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (cc: string) => { try { return names.of(cc) ?? cc; } catch { return cc; } };

type SortKey = 'name' | 'country' | 'distM' | 'pop' | 'offM';
let sortKey: SortKey = 'distM', sortDir = 1;
let current: { places: Place[]; total: number; unit: Unit; label: string; loading: boolean; error: string; ring: boolean } = { places: [], total: 0, unit: 'km', label: '', loading: false, error: '', ring: false };
let onPick: (p: Place) => void = () => {};
let onSortOrFilter: () => void = () => {};

export function initResults(pick: (p: Place) => void, refresh: () => void) {
  onPick = pick; onSortOrFilter = refresh;
  document.querySelectorAll<HTMLButtonElement>('th button').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.sort as SortKey;
    if (k === sortKey) sortDir = -sortDir; else { sortKey = k; sortDir = k === 'pop' ? -1 : 1; }
    render();
  }));
  $<HTMLInputElement>('#filter').addEventListener('input', render);
  $('#btn-csv').addEventListener('click', downloadCsv);
}
export const getFilter = () => $<HTMLInputElement>('#filter').value.trim().toLowerCase();

export function setResults(p: Partial<typeof current>) {
  if (p.ring !== undefined && p.ring !== current.ring) { sortKey = p.ring ? 'offM' : 'distM'; sortDir = 1; }
  current = { ...current, ...p }; render();
}

function visible(): Place[] {
  const f = getFilter();
  const list = f ? current.places.filter((p) => p.name.toLowerCase().includes(f)) : [...current.places];
  const cmp = (a: Place, b: Place) => {
    const x = sortKey === 'country' ? countryName(a.country) : a[sortKey];
    const y = sortKey === 'country' ? countryName(b.country) : b[sortKey];
    return (typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)) * sortDir;
  };
  return list.sort(cmp);
}

function render() {
  const s = $('#summary'), body = $('#table tbody');
  const list = visible();
  $<HTMLButtonElement>('#btn-csv').disabled = !current.places.length;
  body.replaceChildren();
  document.querySelectorAll<HTMLElement>('.ring-col').forEach((e) => { e.hidden = !current.ring; });
  if (current.error) s.textContent = current.error;
  else if (current.loading) s.textContent = 'Loading cities…';
  else if (!current.label) s.textContent = 'Draw a circle to see cities.';
  else if (!current.total) s.textContent = `No cities found ${current.ring ? 'at' : 'within'} ${current.label}. Try ${current.ring ? 'a wider tolerance' : 'a bigger radius'} or a lower minimum population.`;
  else s.textContent = `${current.total.toLocaleString()} cities ${current.ring ? 'at' : 'within'} ${current.label}` + (current.total > current.places.length ? ` (showing ${current.ring ? 'closest to the edge' : 'nearest'} ${current.places.length.toLocaleString()}; raise min population${current.ring ? ' or narrow the tolerance' : ' or shrink radius'})` : '');
  for (const p of list) {
    const tr = document.createElement('tr'); tr.tabIndex = 0;
    const cells = [p.name, countryName(p.country), formatDistance(p.distM, current.unit), p.pop.toLocaleString()];
    if (current.ring) cells.push(formatDistance(p.offM, current.unit));
    cells.forEach((t, i) => { const td = document.createElement('td'); td.textContent = t; if (i > 1) td.className = 'num'; tr.append(td); });
    tr.addEventListener('click', () => onPick(p));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') onPick(p); });
    body.append(tr);
  }
}

function downloadCsv() {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['City', 'Country', 'Latitude', 'Longitude', `Distance (${current.unit})`, 'Population', ...(current.ring ? [`Off edge (${current.unit})`] : [])],
    ...visible().map((p) => [p.name, countryName(p.country), p.lat, p.lng, fromMeters(p.distM, current.unit).toFixed(2), p.pop, ...(current.ring ? [fromMeters(p.offM, current.unit).toFixed(2)] : [])])];
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'cities-in-radius.csv' });
  a.click(); URL.revokeObjectURL(url);
}
