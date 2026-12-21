// Konstrukce tvarů 2D kresby (ED3, návrh Editor 2D -2; AutoCAD ARC / CIRCLE TTR / POLYGON / ELLIPSE / SPLINE).
// Elipsa a volná křivka se ukládají jako křivka z oblouků (AutoCAD PELLIPSE = 1, PEDIT › Fit): formát kresby
// se nemění a všechny úpravy ED1 (odsadit, oříznout, zaoblit…) na nich fungují (Rozhodl Code 36, STAV-editor-2d).
import {
  add,
  angleOf,
  arcData,
  arcTangent,
  arcThrough,
  dist,
  mul,
  norm,
  sub,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { DraftPath, DraftShape } from './types.ts';

type ArcShape = Extract<DraftShape, { kind: 'arc' }>;
const polar = (c: Vec2, r: number, a: number): Vec2 => ({
  x: c.x + r * Math.cos(a),
  y: c.y + r * Math.sin(a),
});

/** Oblouk `Path` jako tvar kresby (oblouk proti směru hodin); úsečka = null. */
export function arcShapeOf(p: Path): ArcShape | null {
  if (p.kind !== 'arc' || Math.abs(p.bulge) < 1e-9) return null;
  const { center, radius } = arcData(p);
  const [s, e] = p.bulge > 0 ? [p.start, p.end] : [p.end, p.start];
  return { kind: 'arc', center, radius, start: angleOf(sub(s, center)), end: angleOf(sub(e, center)) };
}

/** Tečný oblouk z bodu `start` ve směru `dir` do bodu `end` (AutoCAD ARC › Continue). */
export function tangentArc(start: Vec2, dir: Vec2, end: Vec2): ArcShape | null {
  return arcShapeOf(arcTangent(start, dir, end));
}

/** Konec tečného oblouku daného poloměrem a středovým úhlem (kladný = doleva, proti směru hodin). */
export function tangentArcEnd(start: Vec2, dir: Vec2, radius: number, sweepDeg: number): Vec2 {
  const t = norm(dir);
  const sweep = (sweepDeg * Math.PI) / 180;
  const left = { x: -t.y, y: t.x };
  const center = add(start, mul(left, Math.sign(sweep || 1) * radius));
  return polar(center, radius, angleOf(sub(start, center)) + sweep);
}

/**
 * Pravidelný mnohoúhelník (AutoCAD POLYGON): `inscribed` = vepsaný (vrcholy na kružnici), jinak opsaný
 * (středy stran na kružnici). Natočení: první vrchol (vepsaný) / střed první strany (opsaný) ve směru `toward`.
 */
export function polygonPath(
  center: Vec2,
  radius: number,
  sides: number,
  inscribed: boolean,
  toward?: Vec2,
): DraftPath {
  const n = Math.max(3, Math.round(sides));
  const r = inscribed ? radius : radius / Math.cos(Math.PI / n);
  const a0 = (toward ? angleOf(sub(toward, center)) : 0) - (inscribed ? 0 : Math.PI / n);
  const points = Array.from({ length: n }, (_, k) => polar(center, r, a0 + (2 * Math.PI * k) / n));
  return { points, bulges: points.map(() => 0), closed: true };
}

/** Křivka z oblouků přes body po trojicích (lichý počet bodů; poslední oblouk může být úsečka). */
export function arcsThrough(pts: readonly Vec2[], closed: boolean): DraftPath {
  const points: Vec2[] = [];
  const bulges: number[] = [];
  for (let i = 0; i + 2 < pts.length; i += 2) {
    const [a, b, c] = [pts[i], pts[i + 1], pts[i + 2]] as [Vec2, Vec2, Vec2];
    const arc = arcThrough(a, b, c);
    points.push(a);
    bulges.push(arc.kind === 'arc' ? arc.bulge : 0);
  }
  if (!closed) {
    points.push(pts[pts.length - 1] as Vec2);
    bulges.push(0);
  }
  return { points, bulges: closed ? bulges : bulges.slice(0, points.length - 1), closed };
}

/** Počet oblouků celé elipsy (odchylka od pravé elipsy pod 0,1 % délky poloosy). */
const ELLIPSE_ARCS = 24;

/**
 * Elipsa (AutoCAD ELLIPSE): střed, konec hlavní poloosy (směr a délka), poměr vedlejší / hlavní; s úhly `from`,
 * `to` (stupně, proti směru hodin od hlavní osy) eliptický oblouk. Uloží se jako křivka z oblouků (PELLIPSE).
 */
export function ellipsePath(center: Vec2, axisEnd: Vec2, ratio: number, from = 0, to = 360): DraftPath {
  const a = dist(center, axisEnd);
  const rot = angleOf(sub(axisEnd, center));
  const b = a * Math.max(1e-3, Math.abs(ratio));
  let sweep = (((to - from) % 360) + 360) % 360;
  if (sweep < 1e-9) sweep = 360;
  const full = sweep >= 360 - 1e-9;
  const arcs = Math.max(2, Math.ceil((ELLIPSE_ARCS * sweep) / 360));
  const at = (deg: number): Vec2 => {
    const t = (deg * Math.PI) / 180;
    const [x, y] = [a * Math.cos(t), b * Math.sin(t)];
    return add(center, {
      x: x * Math.cos(rot) - y * Math.sin(rot),
      y: x * Math.sin(rot) + y * Math.cos(rot),
    });
  };
  const pts = Array.from({ length: 2 * arcs + 1 }, (_, k) => at(from + (sweep * k) / (2 * arcs)));
  return arcsThrough(pts, full);
}

/** Bod Catmull-Rom mezi p1 a p2 (t 0–1). */
function catmull(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

/**
 * Volná křivka přes zadané body (AutoCAD SPLINE / PEDIT › Fit): hladká křivka prochází každým bodem; mezi
 * dvěma body jsou dva oblouky. Uloží se jako křivka z oblouků, takže jde odsadit, oříznout i kótovat.
 */
export function fitPath(input: readonly Vec2[], closed = false): DraftPath | null {
  const pts = input.filter((p, i) => i === 0 || dist(p, input[i - 1] as Vec2) > 1e-6);
  if (pts.length < 2) return null;
  if (pts.length === 2 && !closed) return { points: [...pts], bulges: [0], closed: false };
  const n = pts.length;
  const get = (i: number): Vec2 =>
    closed ? (pts[((i % n) + n) % n] as Vec2) : (pts[Math.max(0, Math.min(n - 1, i))] as Vec2);
  const spans = closed ? n : n - 1;
  const dense: Vec2[] = [];
  const SUB = 4;
  for (let i = 0; i < spans; i++)
    for (let k = 0; k < SUB; k++) dense.push(catmull(get(i - 1), get(i), get(i + 1), get(i + 2), k / SUB));
  dense.push(closed ? (pts[0] as Vec2) : (pts[n - 1] as Vec2));
  return arcsThrough(dense, closed);
}

/** Bod dotyku kružnice se středem `c` s čarou / obloukem `e` (kolmý průmět). */
export function touchPoint(e: Path, c: Vec2): Vec2 {
  if (e.kind === 'arc' && Math.abs(e.bulge) > 1e-9) {
    const a = arcData(e);
    return add(a.center, mul(norm(sub(c, a.center)), a.radius));
  }
  const d = norm(sub(e.end, e.start));
  const t = (c.x - e.start.x) * d.x + (c.y - e.start.y) * d.y;
  return add(e.start, mul(d, t));
}
