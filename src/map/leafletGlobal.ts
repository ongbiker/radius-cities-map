import L from 'leaflet';
// leaflet-draw and locatecontrol expect a global L
(window as any).L = L;
export default L;
