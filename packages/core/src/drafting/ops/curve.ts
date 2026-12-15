// Společné kousky úprav 2D kresby (ED1): převod tvaru čára / oblouk ↔ úsek `Path`, úseky křivky s globálním
// parametrem (index úseku + t), nejbližší úsek k bodu a výřez kusu křivky. Úpravy pracují nad úseky
// stejně jako Prodloužit / Oříznout (trim.ts).
import {
  arcData,
  dist,
  leftNormal,
  nearestOnPath,
  norm,
  sub,
  type Path,
  type Vec2,
} from '../../geometry/index.ts';
import { fail } from '../../commands/types.ts';
import { arcSegment, pathSegments } from '../path.ts';
import type { DraftPath, DraftShape } from '../types.ts';

/** Tolerance navázání konců (Spojit, návrh -2, 4.2). */
export const DRAFT_JOIN_TOL = 0.1;

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-12;

/** Čára nebo oblouk jako jeden úsek; jiný tvar = null. */
export function curveOf(s: DraftShape): Path | null {
  if (s.kind === 'line') return { kind: 'line', start: s.a, end: s.b };
  if (s.kind === 'arc') return arcSegment(s.center, s.radius, s.start, s.end);
  return null;
}

/** Úsek jako tvar kresby (oblouk se uloží proti směru hodin). */
export function shapeOfSegment(p: Path): DraftShape {
  if (!isArc(p)) return { kind: 'line', a: p.start, b: p.end };
  const a = arcData(p);
  const ang = (q: Vec2) => Math.atan2(q.y - a.center.y, q.x - a.center.x);
  const [s, e] = a.sweep > 0 ? [p.start, p.end] : [p.end, p.start];
  return { kind: 'arc', center: a.center, radius: a.radius, start: ang(s), end: ang(e) };
}

/** Lomená čára z navazujících úseků (konec posledního = začátek prvního u uzavřené). */
export function pathOfSegments(segs: readonly Path[], closed: boolean): DraftPath {
  const points = segs.map((s) => s.start);
  const last = segs[segs.length - 1];
  if (!closed && last) points.push(last.end);
  const bulges = segs.map((s) => (isArc(s) ? s.bulge : 0));
  if (!closed) bulges.push(0);
  return { points, bulges, closed };
}

/** Úseky křivky / čáry / oblouku (kružnice a šrafa nemají smysl pro úpravu po úsecích). */
export function segmentsOf(s: DraftShape): Path[] | null {
  if (s.kind === 'polyline') return pathSegments(s.path);
  const c = curveOf(s);
  return c ? [c] : null;
}

/** Nejbližší úsek k bodu a parametr na něm. */
export function nearestSegment(segs: readonly Path[], q: Vec2): { index: number; t: number; point: Vec2 } {
  let best = { index: -1, t: 0, point: q, d: Infinity };
  segs.forEach((s, index) => {
    const h = nearestOnPath(s, q);
    if (h.distance < best.d) best = { index, t: h.t, point: h.point, d: h.distance };
  });
  if (best.index < 0) fail('invalid', 'Tvar nemá žádný úsek');
  return best;
}

/** Jednotkový směr úseku v bodě na něm. */
export function directionAt(p: Path, q: Vec2): Vec2 {
  if (!isArc(p)) return norm(sub(p.end, p.start));
  const a = arcData(p);
  const left = leftNormal(norm(sub(q, a.center)));
  return a.sweep > 0 ? left : { x: -left.x, y: -left.y };
}

/** Část úseku mezi parametry t0 < t1 (0..1). */
export function subSegment(p: Path, t0: number, t1: number, at: (p: Path, t: number) => Vec2): Path {
  const start = at(p, t0);
  const end = at(p, t1);
  if (!isArc(p)) return { kind: 'line', start, end };
  const sweep = arcData(p).sweep * (t1 - t0);
  return { kind: 'arc', start, end, bulge: Math.tan(sweep / 4) };
}

/** Úsek je skoro nulový (zbytek po rozdělení na konci). */
export const tiny = (p: Path): boolean => dist(p.start, p.end) < 1e-6 && !isArc(p);
