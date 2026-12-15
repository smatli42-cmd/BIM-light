// Prodloužit a Oříznout pro 2D kresbu (AutoCAD EXTEND / TRIM v rychlém režimu, Archicad Upravit k hraně):
// čára, oblouk, řetězová čára se prodlouží koncem k nejbližší hranici; oříznutí odstraní část mezi
// nejbližšími průsečíky kolem kliknutí (kružnice → oblouk, uzavřená řetězová čára → otevřená, střed čáry →
// dvě čáry). Hranice: líce stěn, osy trámů a ostatní 2D kresba téhož vlastníka. Šrafa se jen přetvaruje úchyty.
import {
  arcData,
  nearestOnPath,
  pathIntersections,
  pathLength,
  pointAt,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import { extendHit, type Boundary, type ExtendHit } from '../trim/plan.ts';
import { shapeSegments } from './path.ts';
import type { DraftPath, DraftShape } from './types.ts';

const TOL = 1;

/** Prodlužovaný úsek u konce (null = tvar nemá volné konce). */
function endSegment(s: DraftShape, end: PathEnd): Path | null {
  if (s.kind === 'line' || s.kind === 'arc') return shapeSegments(s)[0] ?? null;
  if (s.kind !== 'polyline' || s.path.closed) return null;
  const segs = shapeSegments(s);
  return (end === 'start' ? segs[0] : segs[segs.length - 1]) ?? null;
}

/** Konec bližší k bodu. */
export function draftNearerEnd(s: DraftShape, at: Vec2): PathEnd {
  const segs = shapeSegments(s);
  const a = segs[0]?.start;
  const b = segs[segs.length - 1]?.end;
  if (!a || !b) return 'end';
  return Math.hypot(at.x - a.x, at.y - a.y) <= Math.hypot(at.x - b.x, at.y - b.y) ? 'start' : 'end';
}

/** Kam se konec prodlouží; null = tvar nejde prodloužit nebo prodloužení nic neprotne. */
export function draftExtendHit(s: DraftShape, end: PathEnd, bounds: readonly Boundary[]): ExtendHit | null {
  const seg = endSegment(s, end);
  return seg ? extendHit(seg, end, bounds) : null;
}

/** Oblouk se stejným středem s novým koncovým bodem (bulge podle nového středového úhlu). */
function movedArcEnd(seg: Extract<Path, { kind: 'arc' }>, end: PathEnd, to: Vec2): number {
  const { center: c, sweep } = arcData(seg);
  const ang = (p: Vec2) => Math.atan2(p.y - c.y, p.x - c.x);
  const a0 = ang(end === 'start' ? to : seg.start);
  const a1 = ang(end === 'end' ? to : seg.end);
  let sw = a1 - a0;
  if (sweep > 0) while (sw <= 0) sw += 2 * Math.PI;
  else while (sw >= 0) sw -= 2 * Math.PI;
  return Math.tan(sw / 4);
}

/** Tvar s koncem `end` posunutým do bodu na nosné křivce koncového úseku. */
export function withDraftEnd(s: DraftShape, end: PathEnd, to: Vec2): DraftShape {
  if (s.kind === 'line') return end === 'start' ? { ...s, a: to } : { ...s, b: to };
  if (s.kind === 'arc') {
    const a = Math.atan2(to.y - s.center.y, to.x - s.center.x);
    return end === 'start' ? { ...s, start: a } : { ...s, end: a };
  }
  if (s.kind !== 'polyline') return s;
  const pts = [...s.path.points];
  const bulges = [...s.path.bulges];
  const i = end === 'start' ? 0 : pts.length - 1;
  const k = end === 'start' ? 0 : bulges.length - 1;
  const seg = endSegment(s, end);
  if (seg?.kind === 'arc') bulges[k] = movedArcEnd(seg, end, to);
  pts[i] = to;
  return { ...s, path: { ...s.path, points: pts, bulges } };
}

/** Část úseku mezi parametry u0 < u1 (0..1 po délce). */
function subSegment(seg: Path, u0: number, u1: number): Path {
  const start = pointAt(seg, u0);
  const end = pointAt(seg, u1);
  if (seg.kind === 'line') return { kind: 'line', start, end };
  const sweep = arcData(seg).sweep * (u1 - u0);
  return { kind: 'arc', start, end, bulge: Math.tan(sweep / 4) };
}

/** Úseky řetězu mezi staničeními t0 < t1 (mm od začátku). */
function subChain(segs: readonly Path[], t0: number, t1: number): Path[] {
  const out: Path[] = [];
  let c = 0;
  for (const seg of segs) {
    const l = pathLength(seg);
    const a = Math.max(t0, c);
    const b = Math.min(t1, c + l);
    if (b - a > 1e-6 && l > 0) out.push(subSegment(seg, (a - c) / l, (b - c) / l));
    c += l;
  }
  return out;
}

/** Tvar z úseků řetězu: jeden úsek = čára / oblouk, víc = otevřená řetězová čára. */
function shapeOfChain(raw: readonly Path[]): DraftShape | null {
  const segs = mergeArcs(raw);
  const first = segs[0];
  if (!first) return null;
  if (segs.length === 1 && first.kind === 'line') return { kind: 'line', a: first.start, b: first.end };
  if (segs.length === 1 && first.kind === 'arc') {
    const { center, radius, sweep } = arcData(first);
    const ang = (p: Vec2) => Math.atan2(p.y - center.y, p.x - center.x);
    const [s, e] = sweep > 0 ? [first.start, first.end] : [first.end, first.start];
    return { kind: 'arc', center, radius, start: ang(s), end: ang(e) };
  }
  const path: DraftPath = {
    points: [...segs.map((p) => p.start), (segs[segs.length - 1] as Path).end],
    bulges: segs.map((p) => (p.kind === 'arc' ? p.bulge : 0)),
    closed: false,
  };
  return { kind: 'polyline', path };
}

/** Sousední oblouky téže kružnice a směru spojí do jednoho (kružnice se při oříznutí rozpadá na dva). */
function mergeArcs(segs: readonly Path[]): Path[] {
  const out: Path[] = [];
  for (const s of segs) {
    const prev = out[out.length - 1];
    if (prev?.kind === 'arc' && s.kind === 'arc') {
      const a = arcData(prev);
      const b = arcData(s);
      const same =
        Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < 0.01 &&
        Math.abs(a.radius - b.radius) < 0.01 &&
        a.sweep * b.sweep > 0 &&
        Math.abs(a.sweep + b.sweep) < 2 * Math.PI - 1e-6;
      if (same) {
        out[out.length - 1] = {
          kind: 'arc',
          start: prev.start,
          end: s.end,
          bulge: Math.tan((a.sweep + b.sweep) / 4),
        };
        continue;
      }
    }
    out.push(s);
  }
  return out;
}

/** Staničení průsečíků tvaru s hranicemi (bez konců). */
function cutStations(segs: readonly Path[], bounds: readonly Boundary[]): number[] {
  const out: number[] = [];
  let c = 0;
  for (const seg of segs) {
    const l = pathLength(seg);
    for (const b of bounds)
      for (const curve of b.curves)
        for (const q of pathIntersections(seg, curve, TOL)) out.push(c + nearestOnPath(seg, q).t * l);
    c += l;
  }
  return [...new Set(out.map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
}

export type DraftTrim =
  | { readonly mode: 'none' }
  /** pieces = tvary, které zůstanou (první nahradí původní položku, druhý je nová položka). */
  | { readonly mode: 'start' | 'end' | 'middle' | 'open'; readonly pieces: readonly DraftShape[] };

/** Oříznutí tvaru v místě kliknutí `at` (bod na části, která se odstraní). */
export function draftTrim(s: DraftShape, at: Vec2, bounds: readonly Boundary[]): DraftTrim {
  if (s.kind === 'hatch' || s.kind === 'text' || s.kind === 'label' || s.kind === 'dim')
    return { mode: 'none' };
  const closed = s.kind === 'circle' || (s.kind === 'polyline' && s.path.closed);
  const segs = shapeSegments(s);
  const total = segs.reduce((sum, p) => sum + pathLength(p), 0);
  const cuts = cutStations(segs, bounds).filter((x) => closed || (x > TOL && x < total - TOL));
  const sc = clickStation(segs, at);
  if (closed) {
    if (cuts.length < 2) return { mode: 'none' };
    const after = cuts.find((x) => x > sc) ?? (cuts[0] as number) + total;
    const before = [...cuts].reverse().find((x) => x < sc) ?? (cuts[cuts.length - 1] as number) - total;
    const twice = [...segs, ...segs];
    // Zůstane úsek od „after“ dál přes začátek až k „before“ (řetěz zdvojený, aby šlo projít začátkem).
    const wrapped = after >= total;
    const from = wrapped ? after - total : after;
    const to = before < 0 ? before + total : wrapped ? before : before + total;
    const piece = shapeOfChain(subChain(twice, from, to));
    return piece ? { mode: 'open', pieces: [piece] } : { mode: 'none' };
  }
  const before = [...cuts].reverse().find((x) => x < sc);
  const after = cuts.find((x) => x > sc);
  if (before === undefined && after === undefined) return { mode: 'none' };
  const keep = [
    before !== undefined ? shapeOfChain(subChain(segs, 0, before)) : null,
    after !== undefined ? shapeOfChain(subChain(segs, after, total)) : null,
  ].filter((x): x is DraftShape => !!x);
  const mode =
    before !== undefined && after !== undefined ? 'middle' : before !== undefined ? 'end' : 'start';
  return { mode, pieces: keep };
}

function clickStation(segs: readonly Path[], at: Vec2): number {
  let best = { d: Infinity, s: 0 };
  let c = 0;
  for (const seg of segs) {
    const l = pathLength(seg);
    const h = nearestOnPath(seg, at);
    if (h.distance < best.d) best = { d: h.distance, s: c + h.t * l };
    c += l;
  }
  return best.s;
}
