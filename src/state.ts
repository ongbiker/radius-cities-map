import type { Unit } from './geo/units';
export interface Circle { id: number; lat: number; lng: number; radiusM: number }
export interface State { radiusValue: number; unit: Unit; showMarker: boolean; minPop: number; ringOnly: boolean; ringPct: number; circles: Circle[]; selectedId: number | null }

const state: State = { radiusValue: 50, unit: 'km', showMarker: true, minPop: 15000, ringOnly: false, ringPct: 0.5, circles: [], selectedId: null };
const subs = new Set<() => void>();
let nextId = 1;
export const getState = () => state;
export const subscribe = (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach((f) => f());

export function patch(p: Partial<Omit<State, 'circles' | 'selectedId'>>) { Object.assign(state, p); emit(); }
export function addCircle(c: Omit<Circle, 'id'>): Circle {
  const circle = { ...c, id: nextId++ };
  state.circles.push(circle); state.selectedId = circle.id; emit(); return circle;
}
export function updateCircle(id: number, p: Partial<Omit<Circle, 'id'>>) {
  const c = state.circles.find((x) => x.id === id); if (c) { Object.assign(c, p); emit(); }
}
export function removeCircle(id: number) {
  state.circles = state.circles.filter((c) => c.id !== id);
  if (state.selectedId === id) state.selectedId = state.circles.at(-1)?.id ?? null;
  emit();
}
export const clearLast = () => { const c = state.circles.at(-1); if (c) removeCircle(c.id); };
export const clearAll = () => { state.circles = []; state.selectedId = null; emit(); };
export const select = (id: number | null) => { state.selectedId = id; emit(); };
