// Kóta 2D kresby (ED4, návrh Editor 2D -2; AutoCAD DIMALIGNED / DIMRADIUS / DIMDIAMETER / DIMANGULAR /
// DIMARC): geometrie z bodů a hodnota. Body podle druhu (poslední = poloha kótovací čáry / textu):
//   linear / aligned [a, b, at] · radius / diameter [střed, bod na kružnici, at] · angle [vrchol, bod 1. ramene,
//   bod 2. ramene, at] · arcLength [střed, začátek, konec, at].
// Úhel a oblouk měří výseč mezi rameny, ve které leží `at` (AutoCAD: výseč podle polohy kóty), takže kóta
// zůstane správná i po zrcadlení. Lineární (AutoCAD DIMLINEAR, Archicad) měří vodorovně nebo svisle podle
// polohy `at` (standard ručního kreslení 2.20). Kresba (pera, šipky, text) je v draw-dim.ts.
import { add, dist, mul, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
import { roundDecimals } from '../geometry/round.ts';
import type { DraftDimKind } from './types.ts';

const TAU = 2 * Math.PI;
const ang = (c: Vec2, p: Vec2) => Math.atan2(p.y - c.y, p.x - c.x);
const polar = (c: Vec2, r: number, a: number): Vec2 => ({
  x: c.x + r * Math.cos(a),
  y: c.y + r * Math.sin(a),
});
const mod = (a: number) => ((a % TAU) + TAU) % TAU;
/** Kolik bodů druh kóty ukládá (včetně polohy). */
export const DIM_POINTS: Readonly<Record<DraftDimKind, number>> = {
  linear: 3,
  aligned: 3,
  radius: 3,
  diameter: 3,
  angle: 4,
  arcLength: 4,
};

/** Výseč od ramene `a1` proti směru hodin o `sweep`, ve které leží směr `aw`. */
export function sector(c: Vec2, p1: Vec2, p2: Vec2, at: Vec2): { from: number; sweep: number } {
  const [a1, a2, aw] = [ang(c, p1), ang(c, p2), ang(c, at)];
  const s12 = mod(a2 - a1);
  return mod(aw - a1) <= s12 ? { from: a1, sweep: s12 } : { from: a2, sweep: TAU - s12 };
}

/** Oblouk se středem c a poloměrem r od úhlu `from` o `sweep` jako úsek. */
export function arcPath(c: Vec2, r: number, from: number, sweep: number): Path {
  return {
    kind: 'arc',
    start: polar(c, r, from),
    end: polar(c, r, from + sweep),
    bulge: Math.tan(sweep / 4),
  };
}

/** Měřená hodnota (mm, u úhlu stupně); NaN = body nedávají smysl. */
export function dimValue(kind: DraftDimKind, pts: readonly Vec2[]): number {
  const [p0, p1, p2] = pts as [Vec2, Vec2, Vec2];
  if (pts.length < DIM_POINTS[kind]) return Number.NaN;
  if (kind === 'aligned') return dist(p0, p1);
  if (kind === 'linear') return Math.abs(dot(sub(p1, p0), linearDir(p0, p1, p2)));
  if (kind === 'radius') return dist(p0, p1);
  if (kind === 'diameter') return 2 * dist(p0, p1);
  const s = sector(p0, p1, p2, pts[3] as Vec2);
  return kind === 'angle' ? (s.sweep * 180) / Math.PI : dist(p0, p1) * s.sweep;
}

/** Text kóty se značkou (R, Ø, ⌒, °) a desetinnou čárkou; přepsaný text má přednost, `<>` v něm = hodnota. */
export function dimText(kind: DraftDimKind, value: number, override?: string | null): string {
  if (override) return override.split('<>').join(dimText(kind, value));
  if (!Number.isFinite(value)) return '?';
  const n = (v: number) => String(roundDecimals(v, 1)).replace('.', ',');
  if (kind === 'radius') return `R ${n(value)}`;
  if (kind === 'diameter') return `Ø ${n(value)}`;
  if (kind === 'arcLength') return `⌒ ${n(value)}`;
  if (kind === 'angle') return `${n(value)}°`;
  return n(value);
}

/** Zakončení kóty: hrot a směr, kam šipka míří. */
export interface DimEnd {
  readonly at: Vec2;
  readonly dir: Vec2;
}

/** Čáry kóty (pro kresbu, výběr a přichycení), zakončení a místo textu s natočením. */
export interface DimLayout {
  readonly lines: readonly Path[];
  readonly ends: readonly DimEnd[];
  /** Šipky (poloměr, průměr, úhel, oblouk), jinak šikmé čárky (zarovnaná, ČSN). */
  readonly arrows: boolean;
  readonly textAt: Vec2;
  readonly textAngle: number;
}

const L = (a: Vec2, b: Vec2): Path => ({ kind: 'line', start: a, end: b });
/** Natočení textu, aby byl čitelný zdola nebo zprava (−90°, 90°]. */
const readable = (a: number) => {
  let x = mod(a);
  if (x > Math.PI / 2 + 1e-9 && x <= (3 * Math.PI) / 2 + 1e-9) x -= Math.PI;
  return x > Math.PI ? x - TAU : x;
};

const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;

/**
 * Směr lineární kóty (Archicad / AutoCAD DIMLINEAR): poloha nad nebo pod body = vodorovná, vlevo nebo vpravo =
 * svislá; mimo oba rozsahy rozhodne větší přesah, uvnitř větší rozdíl souřadnic.
 */
export function linearDir(a: Vec2, b: Vec2, at: Vec2): Vec2 {
  const out = (v: number, p: number, q: number) => Math.max(Math.min(p, q) - v, v - Math.max(p, q), 0);
  const [ox, oy] = [out(at.x, a.x, b.x), out(at.y, a.y, b.y)];
  const horiz = ox === 0 && oy === 0 ? Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) : oy >= ox;
  return horiz ? { x: 1, y: 0 } : { x: 0, y: 1 };
}

/** Kóta podél směru `d`: kótovací čára místem `at`, vynášecí čáry z obou bodů kolmo k ní. */
function along([a, b, at]: readonly Vec2[], d: Vec2, gap: number): DimLayout {
  const n = { x: -d.y, y: d.x };
  const offOf = (p: Vec2) => dot(sub(at as Vec2, p), n);
  const [oa, ob] = [offOf(a as Vec2), offOf(b as Vec2)];
  const [a2, b2] = [add(a as Vec2, mul(n, oa)), add(b as Vec2, mul(n, ob))];
  const ext = (p: Vec2, q: Vec2, off: number) => {
    const s = Math.sign(off) || 1;
    return L(add(p, mul(n, s * Math.min(gap, Math.abs(off) / 2))), add(q, mul(n, s * gap)));
  };
  const lines = [
    L(a2, b2),
    ...(Math.abs(oa) > 1e-9 ? [ext(a as Vec2, a2, oa)] : []),
    ...(Math.abs(ob) > 1e-9 ? [ext(b as Vec2, b2, ob)] : []),
  ];
  const mid = mul(add(a2, b2), 0.5);
  return {
    lines,
    ends: [
      { at: a2, dir: d },
      { at: b2, dir: d },
    ],
    arrows: false,
    textAt: mid,
    textAngle: readable(Math.atan2(d.y, d.x)),
  };
}

function radial(kind: 'radius' | 'diameter', [c, tip, at]: readonly Vec2[]): DimLayout {
  const [cc, t, p] = [c as Vec2, tip as Vec2, at as Vec2];
  const r = dist(cc, t);
  const u = norm(sub(t, cc));
  const opp = sub(mul(cc, 2), t);
  const outside = dist(cc, p) > r;
  const lines: Path[] = [kind === 'diameter' ? L(opp, t) : L(cc, t)];
  if (outside) lines.push(L(t, p));
  const ends: DimEnd[] = [{ at: t, dir: outside ? mul(u, -1) : u }];
  if (kind === 'diameter') ends.push({ at: opp, dir: mul(u, -1) });
  return { lines, ends, arrows: true, textAt: outside ? p : mul(add(cc, t), 0.5), textAngle: 0 };
}

function angular(kind: 'angle' | 'arcLength', pts: readonly Vec2[], gap: number): DimLayout {
  const [c, p1, p2, at] = pts as [Vec2, Vec2, Vec2, Vec2];
  const s = sector(c, p1, p2, at);
  const ra = Math.max(dist(c, at), 1e-6);
  const arc = arcPath(c, ra, s.from, s.sweep);
  const lines: Path[] = [arc];
  // Vynášecí čáry: po rameni (úhel) nebo po paprsku (oblouk) od měřeného k kótovacímu oblouku.
  for (const a of [s.from, s.from + s.sweep]) {
    const r0 = kind === 'arcLength' ? dist(c, p1) : Math.min(ra, Math.max(dist(c, p1), dist(c, p2)));
    if (Math.abs(ra - r0) > gap)
      lines.push(L(polar(c, r0 + Math.sign(ra - r0) * gap, a), polar(c, ra + Math.sign(ra - r0) * gap, a)));
  }
  const tan = (a: number, sgn: number) => ({ x: -Math.sin(a) * sgn, y: Math.cos(a) * sgn });
  const midA = s.from + s.sweep / 2;
  return {
    lines,
    ends: [
      { at: arc.start, dir: tan(s.from, -1) },
      { at: arc.end, dir: tan(s.from + s.sweep, 1) },
    ],
    arrows: true,
    textAt: polar(c, ra, midA),
    textAngle: readable(midA + Math.PI / 2),
  };
}

/** Rozvržení kóty z bodů; `gap` = mezera vynášecích čar (mm vlastníka). Null = málo bodů. */
export function dimLayout(kind: DraftDimKind, pts: readonly Vec2[], gap = 1): DimLayout | null {
  if (pts.length < DIM_POINTS[kind]) return null;
  const [a, b, at] = pts as [Vec2, Vec2, Vec2];
  if (kind === 'aligned') return dist(a, b) < 1e-9 ? null : along(pts, norm(sub(b, a)), gap);
  if (kind === 'linear') return dimValue(kind, pts) < 1e-9 ? null : along(pts, linearDir(a, b, at), gap);
  if (kind === 'radius' || kind === 'diameter') return radial(kind, pts);
  return angular(kind, pts, gap);
}
