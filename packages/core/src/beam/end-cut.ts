// Zakončení konců trámu (S4a, hlášení uživatele 2026-11-28): rovina řezu na každém konci – kolmo k ose,
// svisle, vodorovně, pod úhlem, nebo k líci jiného trámu / desky. Těleso = kvádr podél osy prodloužený
// za oba konce a oříznutý oběma rovinami (konvexní těleso → stěny oříznuté poloprostory + nové čelo).
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Beam } from './types.ts';
import { miterPlane, roofEdgePlanes, roofPlanePlanes } from './roof-cut.ts';
import { add3, capPolygon, clipPoly, cross3, dot3, len3, mul3, norm3, sub3, type Plane } from './vec3.ts';

export interface CutFrame {
  readonly a: Vec3;
  readonly left: Vec3;
}

/** Roviny stěn kvádru (body + normály) – „k prvku“ se ořízne k nejbližší z nich. */
export function facePlanes(faces: readonly (readonly Vec3[])[]): Plane[] {
  return faces.flatMap((f) => {
    const [a, b, c] = f;
    if (!a || !b || !c) return [];
    const n = cross3(sub3(b, a), sub3(c, a));
    return len3(n) > 1e-9 ? [{ p: a, n: norm3(n) }] : [];
  });
}

function rotateAbout(v: Vec3, k: Vec3, deg: number): Vec3 {
  const t = (deg * Math.PI) / 180;
  return add3(mul3(v, Math.cos(t)), mul3(cross3(k, v), Math.sin(t)));
}

/** Rovina řezu k prvku: z líců prvku ta, kterou osa protne nejblíž ke konci. */
function toElement(p0: Vec3, out: Vec3, planes: readonly Plane[]): Plane | null {
  let best: Plane | null = null;
  let bestT = Infinity;
  for (const pl of planes) {
    const dn = dot3(out, pl.n);
    if (Math.abs(dn) < 0.1) continue;
    const t = dot3(sub3(pl.p, p0), pl.n) / dn;
    if (Math.abs(t) < Math.abs(bestT)) {
      bestT = t;
      best = { p: add3(p0, mul3(out, t)), n: mul3(pl.n, Math.sign(dn)) };
    }
  }
  return best && Math.abs(bestT) < 20000 ? best : null;
}

/** Roviny líců prvku pro řez „k prvku“ (trám = jeho kvádr bez zakončení, deska = horní a spodní líc). */
export type PlanesOf = (elementId: string) => Plane[];

export function modelPlanes(model: Model, boxOf: (b: Beam) => Vec3[][]): PlanesOf {
  return (id) => {
    const el = model.elements[id];
    if (el?.category === 'beam') return facePlanes(boxOf(el));
    if (el?.category === 'slab') {
      const lv = slabLevels(model, el);
      return [
        { p: { x: 0, y: 0, z: lv.top }, n: { x: 0, y: 0, z: 1 } },
        { p: { x: 0, y: 0, z: lv.bottom }, n: { x: 0, y: 0, z: -1 } },
      ];
    }
    return [];
  };
}

/** Rovina řezu konce (normála ven z tělesa). */
export function endPlane(
  b: Beam,
  end: 'start' | 'end',
  p0: Vec3,
  f: CutFrame,
  planesOf: PlanesOf,
  model?: Model,
): Plane {
  const cut = end === 'start' ? b.startCut : b.endCut;
  const out = end === 'start' ? mul3(f.a, -1) : f.a;
  const square = { p: p0, n: out };
  if (!cut || cut.kind === 'square') return square;
  if (cut.kind === 'vertical') {
    const h = { x: out.x, y: out.y, z: 0 };
    return len3(h) < 1e-3 ? square : { p: p0, n: norm3(h) };
  }
  if (cut.kind === 'horizontal')
    return Math.abs(out.z) < 1e-3 ? square : { p: p0, n: { x: 0, y: 0, z: Math.sign(out.z) } };
  if (cut.kind === 'angle')
    return { p: p0, n: norm3(rotateAbout(out, f.left, Math.max(-80, Math.min(80, cut.angle)))) };
  if (cut.kind === 'roof' || cut.kind === 'roofPlane') {
    if (!model) return square;
    const pls = cut.kind === 'roof' ? roofEdgePlanes(model, cut.roofId) : roofPlanePlanes(model, cut.roofId);
    return toElement(p0, out, pls) ?? square;
  }
  if (cut.kind === 'miter') return (model && miterPlane(model, p0, out, cut.elementId)) ?? square;
  const pls = planesOf(cut.elementId);
  return (cut.side === 'far' ? toFar(p0, out, pls) : toElement(p0, out, pls)) ?? square;
}

/** Vzdálenější líc prvku (tupý spoj: procházející trám jde přes druhý až k jeho vnějšímu líci). */
function toFar(p0: Vec3, out: Vec3, planes: readonly Plane[]): Plane | null {
  let best: Plane | null = null;
  let bestT = -Infinity;
  for (const pl of planes) {
    const dn = dot3(out, pl.n);
    if (Math.abs(dn) < 0.1) continue;
    const t = dot3(sub3(pl.p, p0), pl.n) / dn;
    if (Math.abs(t) < 3000 && t > bestT) {
      bestT = t;
      best = { p: add3(p0, mul3(out, t)), n: mul3(pl.n, Math.sign(dn)) };
    }
  }
  return best;
}

/** Stěny kvádru mezi dvěma prstenci průřezu (2 čela + 4 boky). */
export function boxFaces(p: readonly Vec3[], q: readonly Vec3[]): Vec3[][] {
  const sides = [0, 1, 2, 3].map((i) => {
    const j = (i + 1) % 4;
    return [p[i] as Vec3, p[j] as Vec3, q[j] as Vec3, q[i] as Vec3];
  });
  return [[...p].reverse(), [...q], ...sides];
}

/** Ořízne těleso rovinami řezu (ponechá stranu proti normále) a doplní nová čela. */
export function cutFaces(faces: readonly (readonly Vec3[])[], planes: readonly Plane[]): Vec3[][] {
  const fns = planes.map((pl) => (x: Vec3) => -dot3(sub3(x, pl.p), pl.n));
  const kept = faces
    .map((f) => fns.reduce<Vec3[]>((poly, fn) => (poly.length ? clipPoly(poly, fn) : poly), [...f]))
    .filter((f) => f.length >= 3);
  const pts = kept.flat();
  const caps = planes
    .map((pl) =>
      capPolygon(
        pts.filter((x) => Math.abs(dot3(sub3(x, pl.p), pl.n)) < 1e-6),
        pl.n,
      ),
    )
    .filter((f) => f.length >= 3);
  return [...kept, ...caps];
}
