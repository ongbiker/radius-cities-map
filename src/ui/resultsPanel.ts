import type { Place } from '../cities/findInRadius';
import { formatDistance, fromMeters, type Unit } from '../geo/units';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (cc: string) => { try { return names.of(cc) ?? cc; } catch { return cc; } };

type SortKey = 'name' | 'country' | 'distM' | 'pop';
let sortKey: SortKey = 'distM', sortDir = 1;
let current: { places: Place[]; total: number; unit: Unit; label: string; loading: boolean; error: string } = { places: [], total: 0, unit: 'km', label: '', loading: false, error: '' };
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

export function setResults(p: Partial<typeof current>) { current = { ...current, ...p }; render(); }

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
  if (current.error) s.textContent = current.error;
  else if (current.loading) s.textContent = 'Loading cities…';
  else if (!current.label) s.textContent = 'Draw a circle to see cities.';
  else if (!current.total) s.textContent = `No cities found within ${current.label}. Try a bigger radius or lower the minimum population.`;
  else s.textContent = `${current.total.toLocaleString()} cities within ${current.label}` + (current.total > current.places.length ? ` (showing nearest ${current.places.length.toLocaleString()}; raise min population or shrink radius)` : '');
  for (const p of list) {
    const tr = document.createElement('tr'); tr.tabIndex = 0;
    const cells = [p.name, countryName(p.country), formatDistance(p.distM, current.unit), p.pop.toLocaleString()];
    cells.forEach((t, i) => { const td = document.createElement('td'); td.textContent = t; if (i > 1) td.className = 'num'; tr.append(td); });
    tr.addEventListener('click', () => onPick(p));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') onPick(p); });
    body.append(tr);
  }
}

function downloadCsv() {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['City', 'Country', 'Latitude', 'Longitude', `Distance (${current.unit})`, 'Population'],
    ...visible().map((p) => [p.name, countryName(p.country), p.lat, p.lng, fromMeters(p.distM, current.unit).toFixed(2), p.pop])];
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'cities-in-radius.csv' });
  a.click(); URL.revokeObjectURL(url);
}
