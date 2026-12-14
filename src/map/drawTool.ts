import L from 'leaflet';
export function addDrawTool(map: L.Map, onCircle: (lat: number, lng: number, radiusM: number) => void) {
  const ctl = new (L.Control as any).Draw({
    position: 'topleft',
    draw: { circle: { shapeOptions: { color: '#b53d1b' } }, polyline: false, polygon: false, rectangle: false, marker: false, circlemarker: false },
    edit: false,
  });
  map.addControl(ctl);
  map.on((L as any).Draw.Event.CREATED, (e: any) => {
    const c = e.layer as L.Circle; // we re-create from state, so don't keep this layer
    onCircle(c.getLatLng().lat, c.getLatLng().lng, c.getRadius());
  });
}
