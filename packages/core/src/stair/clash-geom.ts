// Geometrie kontroly kolizí schodiště (etapa K3): půdorysná obálka konvexního tělesa, ořez mnohoúhelníku
// konvexním mnohoúhelníkem (Sutherland–Hodgman), výškový rozsah tělesa nad obdélníkem a rovinná data stěn
// a dveří (osa, normála, obrys, úrovně, prostor před dveřmi). Jen čte model.
import { column } from '../outline2d/union.ts';
import { clipPoly } from '../beam/vec3.ts';
import type { Vec3 } from '../covering/frame.ts';
import {
  add,
  arcData,
  cross,
  dot,
  mul,
  norm,
  pathLength,
  pointAt,
  sub,
  type Vec2,
} from '../geometry/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { withParts } from '../memo/model-parts.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import type { StairSolid } from './solids.ts';

export interface Box2 {
  readonly min: Vec2;
  readonly max: Vec2;
}

export const boxOfPts = (p: readonly Vec2[]): Box2 => ({
  min: { x: Math.min(...p.map((q) => q.x)), y: Math.min(...p.map((q) => q.y)) },
  max: { x: Math.max(...p.map((q) => q.x)), y: Math.max(...p.map((q) => q.y)) },
});
export const boxesMeet = (a: Box2, b: Box2, tol = 0) =>
  a.min.x < b.max.x + tol && b.min.x < a.max.x + tol && a.min.y < b.max.y + tol && b.min.y < a.max.y + tol;

/** Konvexní obálka bodů proti směru hodin (Andrew). */
export function hull(points: readonly Vec2[]): Vec2[] {
  const p = [...points].sort((a, b) => column(a.x) - column(b.x) || a.y - b.y);
  if (p.length < 3) return p;
  const half = (list: Vec2[]) => {
    const h: Vec2[] = [];
    for (const q of list) {
      while (
        h.length >= 2 &&
        cross(sub(h[h.length - 1] as Vec2, h[h.length - 2] as Vec2), sub(q, h[h.length - 2] as Vec2)) <= 1e-9
      )
        h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...half(p), ...half([...p].reverse())];
}

/** Ořízne mnohoúhelník `subject` konvexním `clip` (proti směru hodin). */
export function clipConvex(subject: readonly Vec2[], clip: readonly Vec2[]): Vec2[] {
  let out = [...subject];
  for (let i = 0; i < clip.length && out.length; i++) {
    const [a, b] = [clip[i] as Vec2, clip[(i + 1) % clip.length] as Vec2];
    const side = (p: Vec2) => cross(sub(b, a), sub(p, a));
    const next: Vec2[] = [];
    out.forEach((p, k) => {
      const q = out[(k + 1) % out.length] as Vec2;
      const [sp, sq] = [side(p), side(q)];
      if (sp >= 0) next.push(p);
      if (sp >= 0 !== sq >= 0) next.push(add(p, mul(sub(q, p), sp / (sp - sq))));
    });
    out = next;
  }
  return out;
}

export function area(p: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [u, v] = [p[i] as Vec2, p[(i + 1) % p.length] as Vec2];
    a += u.x * v.y - v.x * u.y;
  }
  return Math.abs(a / 2);
}

/** Těleso schodiště v půdorysu: obálka, rámeček a výškový rozsah. */
export interface SolidPlan {
  readonly solid: StairSolid;
  readonly hull: Vec2[];
  readonly box: Box2;
  readonly z0: number;
  readonly z1: number;
}

export function solidPlan(s: StairSolid): SolidPlan {
  const pts = s.faces.flat();
  const h = hull(pts.map((p) => ({ x: p.x, y: p.y })));
  return {
    solid: s,
    hull: h,
    box: boxOfPts(h),
    z0: Math.min(...pts.map((p) => p.z)),
    z1: Math.max(...pts.map((p) => p.z)),
  };
}

/** Výškový rozsah tělesa nad konvexním obrysem `rect` (proti směru hodin), nebo null mimo něj. */
export function zRangeOver(s: StairSolid, rect: readonly Vec2[]): [number, number] | null {
  const fns = rect.map((a, i) => {
    const b = rect[(i + 1) % rect.length] as Vec2;
    return (p: Vec3) => cross(sub(b, a), sub({ x: p.x, y: p.y }, a));
  });
  const pts = s.faces.flatMap((f) =>
    fns.reduce((poly, fn) => (poly.length ? clipPoly(poly, fn) : poly), [...f]),
  );
  if (pts.length < 3) return null;
  return [Math.min(...pts.map((p) => p.z)), Math.max(...pts.map((p) => p.z))];
}

/** Stěna pro kontrolu: obrys, úrovně, normála v bodě a poloha líců vůči ose. */
export interface WallPlan {
  readonly wall: Wall;
  /** Celá stěna i přes okna a dveře (výklenky jsou vyříznuté); co je celé v otvoru, řeší `inOpening`. */
  readonly outline: readonly Vec2[];
  /** Kusy stěny mezi otvory. */
  readonly pieces: readonly (readonly Vec2[])[];
  readonly box: Box2;
  readonly bottom: number;
  readonly top: number;
  /** Jednotková normála stěny v bodě (u oblouku radiálně). */
  readonly normalAt: (p: Vec2) => Vec2;
}

/** Model bez průchozích otvorů: obrys stěny se u nich dělí na kusy a parapet by kontrola neviděla. */
const solidWalls = modelMemo(
  () => 'all',
  (m): Model =>
    withParts(m, {
      openings: Object.fromEntries(Object.entries(m.openings).filter(([, o]) => o.kind !== 'through')),
    }),
);

export function wallPlan(m: Model, w: Wall): WallPlan {
  const g = wallGeometry(m, w);
  const { outline } = wallGeometry(solidWalls(m), w);
  const h = resolveHeight(m, w.height);
  const path = w.path;
  const normalAt = (p: Vec2): Vec2 => {
    if (path.kind === 'arc') return norm(sub(p, arcData(path).center));
    const d = norm(sub(path.end, path.start));
    return { x: -d.y, y: d.x };
  };
  const levels = { bottom: h.bottom, top: h.top };
  return { wall: w, outline, pieces: g.outlines, box: boxOfPts(outline), ...levels, normalAt };
}

/** Leží průnik `inter` se stěnou celý v jejím průchozím otvoru, výškou `z0`–`z1` mezi parapetem a nadpražím? */
export function inOpening(m: Model, w: Wall, inter: readonly Vec2[], z0: number, z1: number): boolean {
  return Object.values(m.openings).some((o) => {
    if (o.hostId !== w.id || o.kind !== 'through') return false;
    const z = openingZone(m, o, w, 0);
    if (!z || z0 < z.bottom - 1 || z1 > z.top + 1) return false;
    return area(clipConvex(inter, z.rect)) >= area(inter) - 1;
  });
}

/** Otvor ve stěně v půdorysu: obdélník přes tloušťku stěny rozšířený o `reach` na obě strany a úrovně. */
export interface OpeningZone {
  readonly opening: Opening;
  readonly rect: Vec2[];
  readonly bottom: number;
  readonly top: number;
  /** Směr stěny a normála (rect = [podél, napříč]). */
  readonly along: Vec2;
  readonly across: Vec2;
}

export function openingZone(m: Model, o: Opening, w: Wall, reach: number): OpeningZone | null {
  const len = pathLength(w.path);
  if (!(len > 0)) return null;
  const a = pointAt(w.path, Math.max(0, o.offset) / len);
  const b = pointAt(w.path, Math.min(len, o.offset + o.width) / len);
  const along = norm(sub(b, a));
  const across = { x: -along.y, y: along.x };
  const g = wallGeometry(m, w);
  const ds = [g.faces.ref, g.faces.opp].flatMap((f) => [f.start, f.end]).map((p) => dot(sub(p, a), across));
  const [lo, hi] = [Math.min(...ds) - reach, Math.max(...ds) + reach];
  const rect = [
    add(a, mul(across, lo)),
    add(b, mul(across, lo)),
    add(b, mul(across, hi)),
    add(a, mul(across, hi)),
  ];
  const lv = openingLevels(m, o, w);
  return { opening: o, rect, bottom: lv.bottom, top: lv.top, along, across };
}
