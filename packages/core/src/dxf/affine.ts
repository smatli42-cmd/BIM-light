// Zobrazení tvaru při vložení bloku (INSERT: posun, natočení, měřítko, zrcadlení) a při změně velikosti značky.
// Podobnost zachová oblouky a kružnice; nestejné měřítko os z nich udělá křivku z krátkých oblouků (elipsa).
import { arcsThrough } from '../drafting/curves.ts';
import { pathSegments, shapeSegments } from '../drafting/path.ts';
import { mapShape } from '../drafting/transform.ts';
import type { DraftPath, DraftShape } from '../drafting/types.ts';
import { arcData, type Path, type Vec2 } from '../geometry/index.ts';

/** x' = a·x + c·y + e; y' = b·x + d·y + f. */
export interface Affine {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

export const IDENTITY: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
/** Souřadnice OCS s výtažením (0, 0, −1): zrcadlení podle svislé osy (AutoCAD arbitrary axis). */
export const FLIP: Affine = { ...IDENTITY, a: -1 };

export const applyTo = (m: Affine, p: Vec2): Vec2 => ({
  x: m.a * p.x + m.c * p.y + m.e,
  y: m.b * p.x + m.d * p.y + m.f,
});

/** Složení: nejdřív `n`, pak `m`. */
export const compose = (m: Affine, n: Affine): Affine => ({
  a: m.a * n.a + m.c * n.b,
  b: m.b * n.a + m.d * n.b,
  c: m.a * n.c + m.c * n.d,
  d: m.b * n.c + m.d * n.d,
  e: m.a * n.e + m.c * n.f + m.e,
  f: m.b * n.e + m.d * n.f + m.f,
});

export const translate = (x: number, y: number): Affine => ({ ...IDENTITY, e: x, f: y });
export const scale = (x: number, y: number): Affine => ({ ...IDENTITY, a: x, d: y });
export function rotate(deg: number): Affine {
  const t = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  return { a: c, b: s, c: -s, d: c, e: 0, f: 0 };
}

const det = (m: Affine) => m.a * m.d - m.b * m.c;
/** Střední zvětšení (výška písma). */
export const factorOf = (m: Affine): number => Math.sqrt(Math.abs(det(m)));

/** Zachová zobrazení kružnice (stejné měřítko os, bez zkosení)? */
function isSimilar(m: Affine): boolean {
  const eps = 1e-9 * (Math.abs(m.a) + Math.abs(m.b) + Math.abs(m.c) + Math.abs(m.d));
  const s = det(m) < 0 ? -1 : 1;
  return Math.abs(m.a - s * m.d) <= eps && Math.abs(m.b + s * m.c) <= eps;
}

const STEP = Math.PI / 12;

/** Úsek zobrazený nestejným měřítkem: řada oblouků přes body skutečné křivky. */
function bent(seg: Path, m: Affine): DraftPath {
  const line = { points: [applyTo(m, seg.start), applyTo(m, seg.end)], bulges: [0], closed: false };
  if (seg.kind === 'line') return line;
  const { center, radius, sweep } = arcData(seg);
  const a0 = Math.atan2(seg.start.y - center.y, seg.start.x - center.x);
  const n = 2 * Math.max(1, Math.ceil(Math.abs(sweep) / STEP));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = a0 + (sweep * i) / n;
    return applyTo(m, { x: center.x + radius * Math.cos(t), y: center.y + radius * Math.sin(t) });
  });
  return arcsThrough(pts, false);
}

function bentPath(segs: readonly Path[], m: Affine, closed: boolean): DraftPath {
  const parts = segs.map((s) => bent(s, m));
  const points = parts.flatMap((p) => p.points.slice(0, -1));
  const last = parts[parts.length - 1]?.points.slice(-1) ?? [];
  return { points: closed ? points : [...points, ...last], bulges: parts.flatMap((p) => p.bulges), closed };
}

/** Tvar zobrazený maticí; výška písma se násobí středním zvětšením. */
export function mapAffine(s: DraftShape, m: Affine): DraftShape {
  const k = factorOf(m);
  const f = (p: Vec2) => applyTo(m, p);
  if (s.kind === 'text') return { ...s, at: f(s.at), height: s.height * k };
  if (isSimilar(m) || s.kind === 'line') {
    const out = mapShape(s, f, det(m) < 0);
    return out.kind === 'arc' || out.kind === 'circle' ? { ...out, radius: out.radius * k } : out;
  }
  const path = (p: DraftPath) => bentPath(pathSegments(p), m, p.closed);
  if (s.kind === 'hatch') return { ...s, boundary: path(s.boundary), holes: s.holes.map(path) };
  if (s.kind === 'polyline') return { kind: 'polyline', path: path(s.path) };
  return { kind: 'polyline', path: bentPath(shapeSegments(s), m, s.kind === 'circle') };
}
