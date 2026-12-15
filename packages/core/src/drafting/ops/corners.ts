// Zaoblení a zkosení rohů křivky (AutoCAD FILLET / CHAMFER volba Křivka; návrh Editor 2D -2, 4.2): roh mezi
// dvěma rovnými úseky se nahradí obloukem (bulge) nebo úsečkou. Výsledek zůstane jednou křivkou. Roh, na
// který úsek nestačí, se přeskočí (AutoCAD „příliš krátký“); u oblouku se roh nemění.
import { add, cross, dist, dot, mul, norm, sub, type Vec2 } from '../../geometry/index.ts';
import type { DraftPath } from '../types.ts';

/** Úprava jednoho rohu: délky na příchozím a odchozím úseku, bulge nového úseku. */
export type CornerCut = (u1: Vec2, u2: Vec2) => { d1: number; d2: number; bulge: number } | null;

/** Zaoblení poloměrem r (tečná délka r·tan(δ/2), δ = úhel lomu). */
export const filletCut =
  (r: number): CornerCut =>
  (u1, u2) => {
    const delta = Math.acos(Math.max(-1, Math.min(1, dot(u1, u2))));
    if (delta < 1e-9 || r <= 0 || Math.PI - delta < 1e-9) return null;
    const t = r * Math.tan(delta / 2);
    return { d1: t, d2: t, bulge: Math.sign(cross(u1, u2)) * Math.tan(delta / 4) };
  };

/** Zkosení: d1 na příchozím, d2 na odchozím úseku. */
export const chamferCut =
  (d1: number, d2: number): CornerCut =>
  (u1, u2) =>
    Math.abs(cross(u1, u2)) < 1e-9 || (d1 <= 0 && d2 <= 0) ? null : { d1, d2, bulge: 0 };

/** Vzdálenost na druhé čáře ze vzdálenosti a úhlu od první čáry (zákon sinů v trojúhelníku rohu). */
export function chamferSecond(d1: number, angleDeg: number, u1: Vec2, u2: Vec2): number {
  // Vnitřní úhel rohu θ mezi rameny (od rohu k prvnímu a k druhému úseku).
  const theta = Math.acos(Math.max(-1, Math.min(1, dot(mul(u1, -1), u2))));
  const a = (angleDeg * Math.PI) / 180;
  const s = Math.sin(Math.PI - theta - a);
  return s > 1e-9 ? (d1 * Math.sin(a)) / s : Infinity;
}

interface Corner {
  readonly d1: number;
  readonly d2: number;
  readonly bulge: number;
  readonly u1: Vec2;
  readonly u2: Vec2;
}

function cornerAt(p: DraftPath, i: number, cut: CornerCut): Corner | null {
  const n = p.points.length;
  if (!p.closed && (i === 0 || i === n - 1)) return null;
  const prev = (i - 1 + n) % n;
  if (Math.abs(p.bulges[prev] ?? 0) > 1e-12 || Math.abs(p.bulges[i] ?? 0) > 1e-12) return null;
  const P = p.points[i] as Vec2;
  const a = p.points[prev] as Vec2;
  const b = p.points[(i + 1) % n] as Vec2;
  if (dist(a, P) < 1e-9 || dist(P, b) < 1e-9) return null;
  const u1 = norm(sub(P, a));
  const u2 = norm(sub(b, P));
  const c = cut(u1, u2);
  return c ? { ...c, u1, u2 } : null;
}

/** Délka úseku i (z bodu i do i + 1). */
const segLen = (p: DraftPath, i: number) =>
  dist(p.points[i] as Vec2, p.points[(i + 1) % p.points.length] as Vec2);

/**
 * Křivka s upravenými rohy. `only` = jen roh v tomto vrcholu; jinak všechny. Vrací null, když se žádný roh
 * nezměnil.
 */
export function cutCorners(p: DraftPath, cut: CornerCut, only?: number): DraftPath | null {
  const n = p.points.length;
  const corners = p.points.map((_, i) => (only === undefined || only === i ? cornerAt(p, i, cut) : null));
  // Úsek nestačí na oba rohy → pozdější roh se přeskočí.
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const use = (corners[i]?.d2 ?? 0) + (corners[j]?.d1 ?? 0);
    if (use > segLen(p, i) + 1e-9 && (p.closed || i < n - 1)) {
      if (corners[j]) corners[j] = null;
      else corners[i] = null;
    }
  }
  if (!corners.some(Boolean)) return null;
  const points: Vec2[] = [];
  const bulges: number[] = [];
  p.points.forEach((P, i) => {
    const c = corners[i];
    if (!c) return void (points.push(P), bulges.push(p.bulges[i] ?? 0));
    const A = sub(P, mul(c.u1, c.d1));
    const B = add(P, mul(c.u2, c.d2));
    points.push(A, B);
    bulges.push(c.bulge, p.bulges[i] ?? 0);
  });
  // Otevřená křivka: za posledním bodem úsek není (bulges o jednu méně než bodů).
  return { points, bulges: p.closed ? bulges : bulges.slice(0, points.length - 1), closed: p.closed };
}
