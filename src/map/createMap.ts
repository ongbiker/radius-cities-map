import L from './leafletGlobal';
import 'leaflet/dist/leaflet.css';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import { addFullscreen } from './fullscreen';
import { LocateControl } from 'leaflet.locatecontrol';
import 'leaflet.locatecontrol/dist/L.Control.Locate.min.css';

export function createMap(el: HTMLElement): L.Map {
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
  const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery &copy; Esri' });
  const map = L.map(el, { center: [20, 0], zoom: 2, layers: [osm], worldCopyJump: true });
  const labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Labels &copy; Esri' });
  L.control.layers({ Map: osm, Satellite: sat }, { Labels: labels }).addTo(map);
  addFullscreen(map);
  L.control.scale({ imperial: true, metric: true }).addTo(map);
  new LocateControl({ position: 'topleft', strings: { title: 'Show my location' }, flyTo: true }).addTo(map);
  return map;
}
