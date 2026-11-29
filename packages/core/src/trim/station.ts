// Staničení po křivce (mm od začátku) pro Prodloužit / Oříznout (pravidla-interakce: Prodloužit a oříznout).
// Úsečka: znaménková vzdálenost po přímce (záporná = před začátkem). Oblouk: délka po kružnici ve směru
// oblouku v rozsahu [0, obvod) – bod za koncem i před začátkem leží na téže kružnici (základ 23).
import {
  angleOf,
  arcData,
  carrierOf,
  dot,
  intersect,
  onPath,
  pathLength,
  projectOnCarrier,
  sub,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

/** Obvod kružnice oblouku (u úsečky nekonečno). */
export function circumference(p: Path): number {
  return isArc(p) ? 2 * Math.PI * arcData(p).radius : Infinity;
}

/** Staničení bodu ležícího na nosné křivce. */
export function stationOf(p: Path, q: Vec2): number {
  if (!isArc(p)) {
    const d = sub(p.end, p.start);
    return dot(sub(q, p.start), d) / Math.hypot(d.x, d.y);
  }
  const a = arcData(p);
  const dir = Math.sign(a.sweep);
  let ang = (angleOf(sub(q, a.center)) - angleOf(sub(p.start, a.center))) * dir;
  while (ang < 0) ang += 2 * Math.PI;
  while (ang >= 2 * Math.PI) ang -= 2 * Math.PI;
  return ang * a.radius;
}

/** Vzdálenost od konce `end` ven ze křivky k bodu na nosné křivce (záporná = bod leží na křivce). */
export function beyond(p: Path, end: PathEnd, q: Vec2): number {
  const s = stationOf(p, q);
  const l = pathLength(p);
  const c = circumference(p);
  if (end === 'end') return s - l;
  return c === Infinity ? -s : s > l ? c - s : -s;
}

/** Průsečíky nosné křivky dráhy `p` s křivkou `curve` (jen v rozsahu `curve`), promítnuté na nosnou křivku. */
export function carrierHits(p: Path, curve: Path): Vec2[] {
  const c = carrierOf(p);
  return intersect(c, carrierOf(curve))
    .filter((q) => onPath(curve, q, 1e-3))
    .map((q) => projectOnCarrier(q, c));
}
