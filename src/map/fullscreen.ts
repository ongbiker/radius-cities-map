import L from './leafletGlobal';

export function addFullscreen(map: L.Map) {
  const el = map.getContainer();
  const Ctl = L.Control.extend({
    onAdd() {
      const b = L.DomUtil.create('a', 'leaflet-bar leaflet-control fs-btn') as HTMLAnchorElement;
      b.href = '#'; b.role = 'button'; b.title = 'Toggle fullscreen'; b.setAttribute('aria-label', 'Toggle fullscreen map');
      b.textContent = '⛶';
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, 'click', (e) => {
        L.DomEvent.preventDefault(e);
        if (document.fullscreenElement) void document.exitFullscreen(); else void el.requestFullscreen?.();
      });
      return b;
    },
  });
  map.addControl(new Ctl({ position: 'topleft' }));
  document.addEventListener('fullscreenchange', () => setTimeout(() => map.invalidateSize(), 100));
}
