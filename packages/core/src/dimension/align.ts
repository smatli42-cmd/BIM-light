// Poloha kótovací čáry a zarovnání kót (pravidla-interakce, kóty 3–4, 7).
// Poloha čáry = souřadnice c podél kanonické normály čáry; rovnoběžné kóty se stejným c leží v řadě.
import { arcOffset, radialOffset, radialPoints } from './radial.ts';
import {
  add,
  arcData,
  cross,
  dist,
  dot,
  leftNormal,
  mul,
  norm,
  offsetPath,
  pointAt,
  sub,
  tangentAt,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { measuredFace } from './arc-dim.ts';
import { dimensionProblem, facePath } from './measure.ts';
import { isOutlineRef, isRadial, type Dimension, type DimRef, type LinearDimension } from './types.ts';

export interface DimensionLine {
  /** Směr kótovací čáry (jednotkový). */
  readonly dir: Vec2;
  /** Kanonická normála čáry (x > 0, nebo x = 0 a y > 0). */
  readonly normal: Vec2;
  /** Poloha čáry podél normály (mm). */
  readonly c: number;
  readonly start: Vec2;
  readonly end: Vec2;
}

function canonicalNormal(dir: Vec2): Vec2 {
  const n = leftNormal(dir);
  return n.x < -1e-9 || (Math.abs(n.x) <= 1e-9 && n.y < 0) ? mul(n, -1) : n;
}

function lineFrom(start: Vec2, end: Vec2): DimensionLine | null {
  const v = sub(end, start);
  if (Math.hypot(v.x, v.y) < 1e-6) return null;
  const dir = norm(v);
  const normal = canonicalNormal(dir);
  return { dir, normal, c: dot(start, normal), start, end };
}

/** Kótovací čára délkové nebo vzdálenostní kóty (úhlová nemá přímou čáru → null). */
export function dimensionLine(model: Model, d: Dimension): DimensionLine | null {
  if (d.kind === 'angular' || (d.kind === 'linear' && d.arc) || dimensionProblem(model, d)) return null;
  if (d.kind === 'length') {
    const face = facePath(model, d.ref);
    if (isRadial(d.measure)) return null;
    if (d.measure === 'chord') {
      const n = leftNormal(norm(sub(face.end, face.start)));
      return lineFrom(add(face.start, mul(n, d.offset)), add(face.end, mul(n, d.offset)));
    }
    if (face.kind !== 'line') return null;
    const l = offsetPath(face, d.offset);
    return lineFrom(l.start, l.end);
  }
  const fa = facePath(model, d.refs[0]);
  const fb = facePath(model, d.refs[1]);
  const radial = radialPoints(fa, fb, d.offset);
  if (radial) return lineFrom(radial.base, radial.pB);
  const base = add(lineAnchor(fa, d), mul(tangentAt(fa, 'start'), d.offset));
  const db = tangentAt(fb, 'start');
  const pB = {
    x: fb.start.x + db.x * dot(sub(base, fb.start), db),
    y: fb.start.y + db.y * dot(sub(base, fb.start), db),
  };
  return lineFrom(base, pB);
}

/** Kóta s odsazením takovým, aby čára procházela bodem `p` (nese se na myši). */
export function withLineThrough(model: Model, d: Dimension, p: Vec2): Dimension {
  if (d.kind === 'angular' || dimensionProblem(model, d)) return d;
  if (d.kind === 'linear' && d.arc) {
    const face = measuredFace(model, d.arc);
    return face ? { ...d, offset: dist(p, arcData(face).center) - arcData(face).radius } : d;
  }
  if (d.kind === 'length' && isRadial(d.measure)) {
    const offset = arcOffset(facePath(model, d.ref), p);
    return offset === null ? d : { ...d, offset };
  }
  const line = dimensionLine(model, d);
  if (!line) return d;
  const c = dot(p, line.normal);
  if (d.kind === 'length') {
    const face = facePath(model, d.ref);
    const ln =
      d.measure === 'chord'
        ? leftNormal(norm(sub(face.end, face.start)))
        : leftNormal(tangentAt(face, 'start'));
    const k = dot(ln, line.normal);
    return Math.abs(k) < 1e-9 ? d : { ...d, offset: (c - dot(face.start, line.normal)) / k };
  }
  const fa = facePath(model, d.refs[0]);
  const radial = radialOffset(fa, facePath(model, d.refs[1]), p);
  if (radial !== null) return { ...d, offset: radial };
  const k = dot(tangentAt(fa, 'start'), line.normal);
  if (Math.abs(k) < 1e-9) return d;
  const from = (t: number) => (c - dot(pointAt(fa, t), line.normal)) / k;
  if (isCorner(d.refs[0])) return { ...d, offset: from(0.5) };
  const [s, e] = [from(0), from(1)];
  return Math.abs(s) <= Math.abs(e)
    ? { ...d, anchor: 'start', offset: s }
    : { ...d, anchor: 'end', offset: e };
}

const isCorner = (r: DimRef) => isOutlineRef(r) && r.vertex !== undefined;

/**
 * Bod prvního líce, od kterého se měří poloha kótovací čáry: bližší konec uložený při usazení (kóta drží
 * odsazení od stěny u toho konce), u starších kót a rohu obrysu střed líce.
 */
/**
 * Kóta s odsazením `offset` čteným od středu měřeného místa (jako před kotvou u konce líce):
 * příkazy „Posunout kótovací čáru“ a „Přepnout stranu“ tak dál měří od středu (oprava 2026-12-18).
 */
export function withMidOffset(model: Model, d: Dimension, offset: (mid: number) => number): Dimension {
  if (d.kind !== 'linear' || d.anchor === undefined || dimensionProblem(model, d)) {
    return d.kind === 'angular' ? d : { ...d, offset: offset(d.offset) };
  }
  const fa = facePath(model, d.refs[0]);
  const t = tangentAt(fa, 'start');
  const mid = pointAt(fa, 0.5);
  const now = d.offset + dot(sub(lineAnchor(fa, d), mid), t);
  return withLineThrough(model, d, add(mid, mul(t, offset(now))));
}

export function lineAnchor(fa: Path, d: LinearDimension): Vec2 {
  if (isCorner(d.refs[0])) return pointAt(fa, 0.5);
  return pointAt(fa, d.anchor === 'start' ? 0 : d.anchor === 'end' ? 1 : 0.5);
}

export interface LineSnap {
  /** Bod, kterým má čára procházet (po přichycení). */
  readonly point: Vec2;
  /** Kóta, ke které se čára zarovnala. */
  readonly alignWith: Id | null;
  /** Světle modré vodítko přes obě kóty. */
  readonly guide: readonly [Vec2, Vec2] | null;
}

const span = (l: DimensionLine, dir: Vec2) => {
  const a = dot(l.start, dir);
  const b = dot(l.end, dir);
  return [Math.min(a, b), Math.max(a, b)] as const;
};

/** Přichycení čáry k rovnoběžné kótě poblíž (kóty 3); `exclude` = kóty, které se právě hýbou. */
export function snapDimensionLine(
  model: Model,
  moving: Dimension,
  p: Vec2,
  candidates: readonly Dimension[],
  tol: number,
  exclude: ReadonlySet<Id>,
): LineSnap {
  const own = dimensionLine(model, withLineThrough(model, moving, p));
  if (!own) return { point: p, alignWith: null, guide: null };
  const [lo, hi] = span(own, own.dir);
  let best: { d: number; line: DimensionLine; id: Id } | null = null;
  for (const e of candidates) {
    if (exclude.has(e.id)) continue;
    const l = dimensionLine(model, e);
    if (!l || Math.abs(cross(l.dir, own.dir)) > 0.02) continue;
    const [elo, ehi] = span(l, own.dir);
    if (Math.max(lo, elo) - Math.min(hi, ehi) > 5000) continue;
    const dd = Math.abs(dot(l.start, own.normal) - own.c);
    if (dd <= tol && (!best || dd < best.d)) best = { d: dd, line: l, id: e.id };
  }
  if (!best) return { point: p, alignWith: null, guide: null };
  const c = dot(best.line.start, own.normal);
  const point = {
    x: p.x + own.normal.x * (c - dot(p, own.normal)),
    y: p.y + own.normal.y * (c - dot(p, own.normal)),
  };
  const [blo, bhi] = span(best.line, own.dir);
  const at = (t: number) => ({ x: own.normal.x * c + own.dir.x * t, y: own.normal.y * c + own.dir.y * t });
  return { point, alignWith: best.id, guide: [at(Math.min(lo, blo)), at(Math.max(hi, bhi))] };
}
