// Prodloužení a zkrácení konců trasy zábradlí (připomínka uživatele 2026-12-02: „body na koncích, kterými
// zábradlí natáhnu nebo zkrátím“; Revit tažení konce cesty zábradlí, Archicad uzel zábradlí). Uloží se jako
// délka po trase u instance (extendStart / extendEnd), takže funguje i u hostované trasy (schodiště, hrana desky):
// kladně = konec pokračuje přímo ve směru krajního úseku (i ve sklonu), záporně = trasa se od konce zkrátí.
import type { Vec3 } from '../covering/frame.ts';
import { PathStations } from './station.ts';

/** Nejkratší zbytek trasy po zkrácení (mm v půdorysu). */
export const MIN_RAIL_LENGTH = 100;

function extendStart(path: readonly Vec3[], d: number): Vec3[] {
  const [a, b] = path as [Vec3, Vec3];
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (L < 1e-6) return [...path];
  const k = d / L;
  return [{ x: a.x - (b.x - a.x) * k, y: a.y - (b.y - a.y) * k, z: a.z - (b.z - a.z) * k }, ...path.slice(1)];
}

const reversed = (p: readonly Vec3[]) => [...p].reverse();

/** Trasa po prodloužení / zkrácení konců (mm v půdorysu po trase). */
export function adjustEnds(path: readonly Vec3[], start: number, end: number): Vec3[] {
  if (path.length < 2 || (!start && !end)) return [...path];
  const st = new PathStations(path);
  const s0 = start < 0 ? Math.min(-start, st.length - MIN_RAIL_LENGTH) : 0;
  const s1 = end < 0 ? Math.max(st.length + end, s0 + MIN_RAIL_LENGTH) : st.length;
  let out = s0 > 0 || s1 < st.length ? st.between(Math.max(0, s0), Math.min(st.length, s1)) : [...path];
  if (start > 0) out = extendStart(out, start);
  if (end > 0) out = reversed(extendStart(reversed(out), end));
  return out;
}

/** Délka po trase, o kterou je bod p v půdorysu za koncem (+) nebo před ním (−) – pro úchop konce. */
export function endShift(path: readonly Vec3[], end: 'start' | 'end', p: { x: number; y: number }): number {
  const pts = end === 'start' ? path : reversed(path);
  const [a, b] = pts as [Vec3, Vec3];
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (L < 1e-6) return 0;
  const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / L;
  if (along <= 0) return -along;
  const st = new PathStations(pts);
  return -st.locate(p);
}
