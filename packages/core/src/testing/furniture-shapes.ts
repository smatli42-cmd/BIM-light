// Pomůcky testů skutečných tvarů nábytku (cabinet/real-shapes*.test.ts): objem těles, řez, pohled a půdorys
// v dané podrobnosti.
import { cabinetSectionCut } from '../cabinet/section.ts';
import type { CabinetSolid } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Detail } from '../style/types.ts';
import { drawView } from '../view/draw-view.ts';
import type { fixture } from './fixture.ts';

export type F = ReturnType<typeof fixture>;
/** Prvek, který v testu musí být. */
function need<T>(x: T | undefined): T {
  if (x === undefined) throw new Error('V testu chybí prvek');
  return x;
}
export const ringArea = (r: readonly Vec2[]) =>
  Math.abs(
    r.reduce((a, p, i) => {
      const q = need(r[(i + 1) % r.length]);
      return a + p.x * q.y - q.x * p.y;
    }, 0) / 2,
  );
export const area = (p: PlanePolygon) => ringArea(p.outer) - p.holes.reduce((a, h) => a + ringArea(h), 0);

/** Objem uzavřeného tělesa z jeho stěn (divergence); netěsné těleso by dalo jiné číslo. */
export function volume(xs: readonly CabinetSolid[]): number {
  const det = (a: Vec3, b: Vec3, c: Vec3) =>
    a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x);
  const face = (r: readonly Vec3[]) =>
    r.slice(2).reduce((s, q, i) => s + det(need(r[0]), need(r[i + 1]), q), 0);
  return xs.reduce((s, x) => s + Math.abs(x.faces.reduce((a, r) => a + face(r), 0)) / 6, 0);
}
export function bounds(xs: readonly CabinetSolid[]) {
  const ps = xs.flatMap((x) => x.faces.flat());
  const of = (k: 'x' | 'y' | 'z') => [Math.min(...ps.map((p) => p[k])), Math.max(...ps.map((p) => p[k]))];
  return { x: of('x'), y: of('y'), z: of('z') };
}
/** Řez svislou rovinou x = konst. */
export function cutAt(f: F, id: string, x: number) {
  const [sid] = f.run('section.create', { start: vec(x, -500), end: vec(x, 1500), direction: 'left' });
  const s = need(f.model.sections[sid as string]);
  return cabinetSectionCut(
    f.model,
    f.model.cabinets[id] as Cabinet,
    effectiveFrame(f.model.sectionPresets, s),
    s,
  );
}
export const lines = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'line' ? [p] : []));
/** Pohled zepředu (nebo z levého boku) v dané podrobnosti. */
export function look(f: F, id: string, detail: Detail, side = false) {
  const [start, end] = side ? [vec(-500, 1500), vec(-500, -500)] : [vec(-500, -500), vec(3000, -500)];
  const [sid] = f.run('section.create', { start, end, direction: 'left', kind: 'elevation' });
  const s = need(f.model.sections[sid as string]);
  const m = {
    ...f.model,
    sections: { ...f.model.sections, [s.id]: { ...s, local: { ...s.local, detail } } },
  };
  return lines(drawSection(m, s.id).primitives).filter((p) => p.source.elementId === id);
}
export function plan(f: F, id: string, detail: Detail) {
  const v = need(f.model.views[f.viewId]);
  const m = { ...f.model, views: { ...f.model.views, [f.viewId]: { ...v, local: { ...v.local, detail } } } };
  return lines(drawView(m, f.viewId).primitives).filter((p) => p.source.elementId === id);
}
