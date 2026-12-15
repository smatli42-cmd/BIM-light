// Zaoblit a Zkosit dvě samostatné položky (AutoCAD FILLET / CHAMFER; návrh Editor 2D -2, 4.2): střed tečného
// oblouku leží na průsečíku rovnoběžek obou čar / soustředných kružnic oblouků ve vzdálenosti R; z řešení se
// vezme to, jehož body dotyku jsou nejblíž místům kliknutí (část, která zůstane). R 0 = ostrý roh,
// rovnoběžky = půlkruh (Rozhodl Code 3). Čára / oblouk se zkrátí nebo prodlouží k bodu dotyku.
import {
  add,
  arcThrough,
  cross,
  dist,
  dot,
  intersect,
  mul,
  norm,
  projectOnCarrier,
  sub,
  type Carrier,
  type Path,
  type Vec2,
} from '../../geometry/index.ts';
import { fail } from '../../commands/types.ts';
import type { DraftShape } from '../types.ts';
import { arcSweep } from '../path.ts';
import { shapeOfSegment } from './curve.ts';

export interface Picked {
  readonly shape: DraftShape;
  /** Místo kliknutí (část, která zůstane). */
  readonly at: Vec2;
}

export interface CornerResult {
  /** Nový tvar první a druhé položky (null = beze změny). */
  readonly a: DraftShape | null;
  readonly b: DraftShape | null;
  /** Nový oblouk / úsečka rohu (null = R 0). */
  readonly added: DraftShape | null;
}

function carrierOfShape(s: DraftShape): Carrier {
  if (s.kind === 'line') return { kind: 'line', p: s.a, d: norm(sub(s.b, s.a)) };
  if (s.kind === 'arc' || s.kind === 'circle') return { kind: 'circle', c: s.center, r: s.radius };
  return fail('invalid', 'Zaoblit jde čára, oblouk nebo kružnice (u křivky volba Křivka nebo dva úseky)');
}

/** Rovnoběžky a soustředné kružnice ve vzdálenosti r (obě strany). */
function offsets(c: Carrier, r: number): Carrier[] {
  if (r === 0) return [c];
  if (c.kind === 'line') {
    const n = { x: -c.d.y, y: c.d.x };
    return [1, -1].map((k) => ({ kind: 'line' as const, p: add(c.p, mul(n, k * r)), d: c.d }));
  }
  return [c.r + r, c.r - r].filter((x) => x > 1e-9).map((x) => ({ kind: 'circle' as const, c: c.c, r: x }));
}

/** Tvar zkrácený / prodloužený k bodu `t`, ponechaná část je ta s bodem kliknutí. */
export function trimTo(s: DraftShape, t: Vec2, keep: Vec2): DraftShape {
  if (s.kind === 'line') {
    const d = sub(s.b, s.a);
    const along = (q: Vec2) => dot(sub(q, s.a), d);
    return along(keep) >= along(t) ? { ...s, a: t } : { ...s, b: t };
  }
  if (s.kind !== 'arc') return s;
  const ang = (q: Vec2) => Math.atan2(q.y - s.center.y, q.x - s.center.x);
  const sweep = arcSweep(s.start, s.end);
  const u = (q: Vec2) => (((ang(q) - s.start) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ut = u(t);
  const keepEnd = ut <= sweep ? u(keep) > ut : ut - sweep > 2 * Math.PI - ut;
  return keepEnd ? { ...s, start: ang(t) } : { ...s, end: ang(t) };
}

function parallelFillet(a: Picked, b: Picked): CornerResult {
  const A = a.shape as Extract<DraftShape, { kind: 'line' }>;
  const B = b.shape as Extract<DraftShape, { kind: 'line' }>;
  const near = dist(A.a, a.at) <= dist(A.b, a.at) ? A.a : A.b;
  const far = near === A.a ? A.b : A.a;
  const d = norm(sub(A.b, A.a));
  const n0 = { x: -d.y, y: d.x };
  const gap = dot(sub(B.a, A.a), n0);
  if (Math.abs(gap) < 1e-6) fail('invalid', 'Čáry leží na sobě – není co zaoblit');
  const e2 = add(near, mul(n0, gap));
  const out = norm(sub(near, far));
  const top = add(add(near, mul(n0, gap / 2)), mul(out, Math.abs(gap) / 2));
  const bEnd = dist(B.a, e2) <= dist(B.b, e2) ? 'a' : 'b';
  return {
    a: null,
    b: { ...B, [bEnd]: e2 },
    added: shapeOfSegment(arcThrough(near, top, e2)),
  };
}

/** Zaoblení dvou položek (čára, oblouk, kružnice). `trim` = false nechá položky beze změny. */
export function filletPair(a: Picked, b: Picked, r: number, trim = true): CornerResult {
  if (r < 0) fail('invalid', 'Poloměr nesmí být záporný');
  const ca = carrierOfShape(a.shape);
  const cb = carrierOfShape(b.shape);
  if (ca.kind === 'line' && cb.kind === 'line' && Math.abs(cross(ca.d, cb.d)) < 1e-9)
    return trim ? parallelFillet(a, b) : { ...parallelFillet(a, b), b: null };
  let best: { c: Vec2; ta: Vec2; tb: Vec2; score: number } | null = null;
  for (const oa of offsets(ca, r))
    for (const ob of offsets(cb, r))
      for (const c of intersect(oa, ob)) {
        const ta = projectOnCarrier(c, ca);
        const tb = projectOnCarrier(c, cb);
        const score = dist(ta, a.at) + dist(tb, b.at);
        if (!best || score < best.score) best = { c, ta, tb, score };
      }
  if (!best) return fail('invalid', 'Tvary se s tímto poloměrem nedají zaoblit – zkus menší poloměr');
  const added = r > 0 ? shapeOfSegment(minorArc(best.c, best.ta, best.tb)) : null;
  if (!trim) return { a: null, b: null, added };
  const x = lineCorner(ca, cb);
  return {
    a: trimTo(a.shape, best.ta, keepRef(best.ta, x, a.at)),
    b: trimTo(b.shape, best.tb, keepRef(best.tb, x, b.at)),
    added,
  };
}

/**
 * Bod, podle kterého se pozná ponechaná část: za bodem dotyku `t` směrem od rohu `x` (klik mezi dotykem
 * a rohem by jinak nechal kousek u rohu – připomínka uživatele 2026-12-15). Bez rohu = místo kliknutí.
 */
function keepRef(t: Vec2, x: Vec2 | undefined, at: Vec2): Vec2 {
  if (!x || dist(t, x) < 1e-9) return at;
  return add(t, sub(t, x));
}

/** Roh dvou rovných čar (průsečík nosných přímek); jiné tvary = undefined. */
function lineCorner(ca: Carrier, cb: Carrier): Vec2 | undefined {
  return ca.kind === 'line' && cb.kind === 'line' ? intersect(ca, cb)[0] : undefined;
}

/** Kratší oblouk se středem c z bodu p do bodu q. */
function minorArc(c: Vec2, p: Vec2, q: Vec2): Path {
  const s = Math.atan2(cross(sub(p, c), sub(q, c)), dot(sub(p, c), sub(q, c)));
  return { kind: 'arc', start: p, end: q, bulge: Math.tan(s / 4) };
}

/** Zkosení dvou čar: d1 na první, d2 na druhé od průsečíku. */
export function chamferPair(a: Picked, b: Picked, d1: number, d2: number, trim = true): CornerResult {
  if (a.shape.kind !== 'line' || b.shape.kind !== 'line')
    fail('invalid', 'Zkosit jde jen rovné čáry (u křivky volba Křivka nebo dva úseky)');
  if (d1 < 0 || d2 < 0) fail('invalid', 'Vzdálenost zkosení nesmí být záporná');
  const ca = carrierOfShape(a.shape);
  const cb = carrierOfShape(b.shape);
  const x = intersect(ca, cb)[0];
  if (!x) return fail('invalid', 'Rovnoběžné čáry nejde zkosit');
  const dir = (c: Carrier, at: Vec2) => {
    const d = (c as Extract<Carrier, { kind: 'line' }>).d;
    return dot(sub(at, x), d) >= 0 ? d : mul(d, -1);
  };
  const pa = add(x, mul(dir(ca, a.at), d1));
  const pb = add(x, mul(dir(cb, b.at), d2));
  const added: DraftShape | null = dist(pa, pb) > 1e-9 ? { kind: 'line', a: pa, b: pb } : null;
  if (!trim) return { a: null, b: null, added };
  return {
    a: trimTo(a.shape, pa, keepRef(pa, x, a.at)),
    b: trimTo(b.shape, pb, keepRef(pb, x, b.at)),
    added,
  };
}

/** Jednotkové směry od průsečíku k místům kliknutí (pro zkosení úhlem). */
export function pairDirections(a: Picked, b: Picked): { u1: Vec2; u2: Vec2 } | null {
  if (a.shape.kind !== 'line' || b.shape.kind !== 'line') return null;
  const ca = carrierOfShape(a.shape) as Extract<Carrier, { kind: 'line' }>;
  const cb = carrierOfShape(b.shape) as Extract<Carrier, { kind: 'line' }>;
  const x = intersect(ca, cb)[0];
  if (!x) return null;
  const toA = dot(sub(a.at, x), ca.d) >= 0 ? ca.d : mul(ca.d, -1);
  const toB = dot(sub(b.at, x), cb.d) >= 0 ? cb.d : mul(cb.d, -1);
  // Jako u rohu křivky: u1 = příchozí směr (k rohu), u2 = odchozí.
  return { u1: mul(toA, -1), u2: toB };
}
