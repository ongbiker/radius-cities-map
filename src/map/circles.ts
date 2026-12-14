import L from 'leaflet';
import type { Circle } from '../state';
import { destination, geodesicCircle } from '../geo/geodesicCircle';
import { distanceM } from '../geo/haversine';
import type { Place } from '../cities/findInRadius';

export class CircleLayer {
  private circles = new Map<number, { c: L.Polygon; m: L.CircleMarker }>();
  private places = L.layerGroup();
  private placeMarkers = new Map<string, L.CircleMarker>();
  private handles: L.Marker[] = [];
  /** called when the user finishes dragging a handle */
  onEdit: (id: number, p: { lat?: number; lng?: number; radiusM?: number }) => void = () => {};
  constructor(private map: L.Map) { this.places.addTo(map); }

  private editHandles(c: Circle | undefined) {
    this.handles.forEach((h) => h.remove()); this.handles = [];
    if (!c) return;
    const icon = (cls: string, label: string) => L.divIcon({ className: `handle ${cls}`, html: `<span aria-hidden="true"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] });
    const poly = this.circles.get(c.id)!.c;
    const center = L.marker([c.lat, c.lng], { draggable: true, icon: icon('h-move', 'Move'), title: 'Drag to move the circle', keyboard: false, zIndexOffset: 1000 }).addTo(this.map);
    const edge = L.marker(destination(c.lat, c.lng, 90, c.radiusM), { draggable: true, icon: icon('h-size', 'Resize'), title: 'Drag to resize the circle', keyboard: false, zIndexOffset: 1000 }).addTo(this.map);
    center.on('drag', () => { const ll = center.getLatLng(); poly.setLatLngs(geodesicCircle(ll.lat, ll.lng, c.radiusM)); edge.setLatLng(destination(ll.lat, ll.lng, 90, c.radiusM)); });
    center.on('dragend', () => { const ll = center.getLatLng().wrap(); this.onEdit(c.id, { lat: ll.lat, lng: ll.lng }); });
    edge.on('drag', () => { const r = Math.max(10, distanceM(c.lat, c.lng, edge.getLatLng().lat, edge.getLatLng().lng)); poly.setLatLngs(geodesicCircle(c.lat, c.lng, r)); });
    edge.on('dragend', () => { const ll = edge.getLatLng(); this.onEdit(c.id, { radiusM: Math.max(10, distanceM(c.lat, c.lng, ll.lat, ll.lng)) }); });
    this.handles = [center, edge];
  }

  sync(list: Circle[], showMarker: boolean, selectedId: number | null, onSelect: (id: number) => void) {
    for (const [id, o] of this.circles) if (!list.some((c) => c.id === id)) { o.c.remove(); o.m.remove(); this.circles.delete(id); }
    for (const c of list) {
      let o = this.circles.get(c.id);
      if (!o) {
        o = {
          c: L.polygon(geodesicCircle(c.lat, c.lng, c.radiusM), { bubblingMouseEvents: false }).addTo(this.map),
          m: L.circleMarker([c.lat, c.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#16222b', fillOpacity: 1 }),
        };
        o.c.on('click', () => onSelect(c.id));
        this.circles.set(c.id, o);
      }
      o.c.setLatLngs(geodesicCircle(c.lat, c.lng, c.radiusM));
      o.m.setLatLng([c.lat, c.lng]);
      const sel = c.id === selectedId;
      o.c.setStyle({ color: '#b53d1b', weight: sel ? 3 : 2, fillColor: '#e4572e', fillOpacity: sel ? 0.25 : 0.15 });
      if (showMarker) o.m.addTo(this.map); else o.m.remove();
    }
    this.editHandles(list.find((c) => c.id === selectedId));
  }
  fit(list: Circle[]) {
    const g = L.featureGroup([...this.circles.values()].map((o) => o.c));
    if (list.length) this.map.fitBounds(g.getBounds(), { padding: [30, 30] });
  }
  showPlaces(places: Place[], onPick: (p: Place) => void) {
    this.places.clearLayers(); this.placeMarkers.clear();
    for (const p of places) {
      const m = L.circleMarker([p.lat, p.lng], { radius: 4, color: '#fff', weight: 1, fillColor: '#0b7a7c', fillOpacity: 1 })
        .bindTooltip(p.name).on('click', () => onPick(p));
      this.places.addLayer(m); this.placeMarkers.set(key(p), m);
    }
  }
  focusPlace(p: Place) {
    this.map.flyTo([p.lat, p.lng], Math.max(this.map.getZoom(), 9));
    this.placeMarkers.get(key(p))?.openTooltip();
  }
}
const key = (p: Place) => `${p.name}|${p.lat}|${p.lng}`;
