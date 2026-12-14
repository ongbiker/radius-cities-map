import './styles/main.css';
import { createMap } from './map/createMap';
import { CircleLayer } from './map/circles';
import { addDrawTool } from './map/drawTool';
import { addCircle, clearAll, clearLast, getState, patch, removeCircle, select, subscribe, updateCircle } from './state';
import { fromMeters, MAX_RADIUS_KM, toMeters, type Unit } from './geo/units';
import { searchPlaces } from './geo/geocode';
import { loadCities } from './cities/loadCities';
import { findInRadius } from './cities/findInRadius';
import { initResults, setResults } from './ui/resultsPanel';
import { decode, encode } from './urlState';
import { circleStats } from './geo/stats';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const map = createMap($('#map'));
const layer = new CircleLayer(map);
const LIMIT = 500;
layer.onEdit = (id, p) => {
  updateCircle(id, p);
  const c = getState().circles.find((x) => x.id === id);
  if (c && p.radiusM) { $<HTMLInputElement>('#radius').value = String(+fromMeters(c.radiusM, getState().unit).toFixed(2)); radiusM(); }
};

function say(id: string, msg: string) { $(id).textContent = msg; }
function radiusM(): number | null {
  const v = parseFloat($<HTMLInputElement>('#radius').value);
  const m = toMeters(v, getState().unit);
  const bad = !(v > 0) || m > MAX_RADIUS_KM * 1000;
  $('#radius').classList.toggle('invalid', bad);
  say('#radius-msg', bad ? `Enter a radius above 0 and up to ${MAX_RADIUS_KM.toLocaleString()} km.` : '');
  return bad ? null : m;
}
function draw(lat: number, lng: number, r = radiusM()) {
  if (r == null) return;
  say('#center-msg', '');
  addCircle({ lat, lng, radiusM: r });
  layer.fit(getState().circles.slice(-1));
}

// --- map / draw tool
let drawing = false; // leaflet-draw also emits a map click when a drag-drawn circle ends
map.on('draw:drawstart', () => { drawing = true; });
map.on('draw:drawstop', () => setTimeout(() => { drawing = false; }, 300));
map.on('click', (e: any) => { if (!drawing) draw(e.latlng.lat, e.latlng.lng); });
addDrawTool(map, (lat, lng, r) => {
  const u = getState().unit;
  $<HTMLInputElement>('#radius').value = String(+fromMeters(r, u).toFixed(2));
  patch({ radiusValue: fromMeters(r, u) });
  draw(lat, lng, r);
});

// --- radius + unit
$('#radius').addEventListener('input', () => { radiusM(); });
document.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((b) => b.addEventListener('click', () => {
  const v = parseFloat($<HTMLInputElement>('#radius').value);
  const from = getState().unit, to = b.dataset.unit as Unit;
  if (from !== to && v > 0) $<HTMLInputElement>('#radius').value = String(+fromMeters(toMeters(v, from), to).toFixed(2));
  document.querySelectorAll('[data-unit]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  patch({ unit: to }); radiusM();
}));

// --- tabs
document.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
}));
const busy = async (btn: HTMLButtonElement, fn: () => Promise<void>) => {
  btn.disabled = true; btn.classList.add('loading');
  try { await fn(); } catch (e) { say('#center-msg', (e as Error).message); } finally { btn.disabled = false; btn.classList.remove('loading'); }
};
$('#btn-loc').addEventListener('click', (e) => busy(e.currentTarget as HTMLButtonElement, () => new Promise<void>((res, rej) => {
  if (!navigator.geolocation) return rej(new Error('Geolocation is not supported by this browser.'));
  navigator.geolocation.getCurrentPosition((p) => { draw(p.coords.latitude, p.coords.longitude); res(); },
    () => rej(new Error('Could not get your location. Allow location access or use another option.')), { timeout: 10000 });
})));
$('#form-name').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $<HTMLInputElement>('#place').value.trim(); if (!q) return;
  const ul = $('#matches'); ul.hidden = true; ul.replaceChildren();
  busy($('#form-name button') as HTMLButtonElement, async () => {
    const found = await searchPlaces(q);
    if (found.length === 1) return draw(found[0].lat, found[0].lng);
    for (const g of found) {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = g.label;
      b.addEventListener('click', () => { ul.hidden = true; ul.replaceChildren(); draw(g.lat, g.lng); });
      li.append(b); ul.append(li);
    }
    ul.hidden = false;
  });
});
$('#form-coord').addEventListener('submit', (e) => {
  e.preventDefault();
  const lat = parseFloat($<HTMLInputElement>('#lat').value), lng = parseFloat($<HTMLInputElement>('#lng').value);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return say('#center-msg', 'Latitude must be -90..90 and longitude -180..180.');
  draw(lat, lng);
});

// --- options
$('#marker').addEventListener('change', (e) => patch({ showMarker: (e.target as HTMLInputElement).checked }));
$('#btn-fit').addEventListener('click', () => layer.fit(getState().circles));
$('#btn-last').addEventListener('click', clearLast);
$('#btn-clear').addEventListener('click', clearAll);
$('#ring').addEventListener('change', (e) => {
  const on = (e.target as HTMLInputElement).checked;
  $<HTMLSelectElement>('#ringpct').disabled = !on; patch({ ringOnly: on });
});
$('#ringpct').addEventListener('change', (e) => patch({ ringPct: +(e.target as HTMLSelectElement).value }));
$('#minpop').addEventListener('change', (e) => { patch({ minPop: +(e.target as HTMLSelectElement).value }); });

// --- results
initResults((p) => layer.focusPlace(p), () => {});
let token = 0;
async function refreshResults() {
  const s = getState(), c = s.circles.find((x) => x.id === s.selectedId);
  const my = ++token;
  if (!c) { layer.showPlaces([], () => {}); return setResults({ places: [], total: 0, label: '', error: '', loading: false }); }
  const r = `${+fromMeters(c.radiusM, s.unit).toFixed(1)} ${s.unit}`;
  const tol = `${+fromMeters(c.radiusM * (s.ringPct / 100), s.unit).toFixed(1)} ${s.unit}`;
  const label = s.ringOnly ? `${r} \u00b1${s.ringPct}% (\u00b1${tol}) from ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}` : `${r} of ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`;
  setResults({ loading: true, error: '', label, unit: s.unit, ring: s.ringOnly });
  try {
    const rows = await loadCities(); if (my !== token) return;
    const bandM = s.ringOnly ? c.radiusM * (s.ringPct / 100) : undefined;
    const f = findInRadius(rows, c, { minPop: s.minPop, limit: LIMIT, bandM });
    layer.showPlaces(f.places, (p) => layer.focusPlace(p));
    setResults({ places: f.places, total: f.total, loading: false });
  } catch (e) { if (my === token) setResults({ loading: false, error: (e as Error).message }); }
}

function renderChips() {
  const s = getState(), ul = $('#chips'); ul.replaceChildren();
  s.circles.forEach((c, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.className = 'chip'; b.type = 'button';
    b.textContent = `#${i + 1} · ${+fromMeters(c.radiusM, s.unit).toFixed(1)} ${s.unit} · ${c.lat.toFixed(2)}, ${c.lng.toFixed(2)}`;
    if (c.id === s.selectedId) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => { select(c.id); layer.fit([c]); });
    const x = document.createElement('button'); x.className = 'x'; x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', `Remove circle ${i + 1}`);
    x.addEventListener('click', () => removeCircle(c.id));
    li.append(b, x); ul.append(li);
  });
}
function renderStats() {
  const s = getState(), c = s.circles.find((x) => x.id === s.selectedId), dl = $('#stats');
  dl.hidden = !c; dl.replaceChildren();
  if (!c) return;
  const st = circleStats(c.radiusM), f = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: n < 100 ? 2 : 0 });
  const rows: [string, string][] = [
    ['Center', `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`],
    ['Circumference', `${f(st.circumferenceKm)} km / ${f(st.circumferenceMi)} mi`],
    ['Area', `${f(st.areaKm2)} km² / ${f(st.areaMi2)} mi²`],
    ['Area (acres)', f(st.areaAcres)],
  ];
  for (const [k, v] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
}
subscribe(() => {
  const s = getState();
  layer.sync(s.circles, s.showMarker, s.selectedId, select);
  renderChips(); renderStats(); refreshResults();
});

// --- shareable URL: restore on load, keep in sync after
const init = decode(location.search);
if (init.unit) {
  patch({ unit: init.unit });
  document.querySelectorAll('[data-unit]').forEach((x) => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.unit === init.unit)));
}
if (init.ringPct !== undefined) {
  patch({ ringOnly: true, ringPct: init.ringPct });
  $<HTMLInputElement>('#ring').checked = true; $<HTMLSelectElement>('#ringpct').disabled = false; $<HTMLSelectElement>('#ringpct').value = String(init.ringPct);
}
if (init.minPop !== undefined) { patch({ minPop: init.minPop }); $<HTMLSelectElement>('#minpop').value = String(init.minPop); }
init.circles.forEach((c) => addCircle(c));
const last = init.circles.at(-1);
if (last) {
  $<HTMLInputElement>('#radius').value = String(+fromMeters(last.radiusM, getState().unit).toFixed(2));
  layer.fit(getState().circles);
}
subscribe(() => {
  const qs = encode(getState());
  history.replaceState(null, '', `${location.pathname}?${qs}`);
});

// offline/install support (production build only)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}); });
}
