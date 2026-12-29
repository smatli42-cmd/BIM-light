// Směr podhledu: natočení podle nejdelší hrany obrysu. Berou ho kóty stran i rozdíl ploch.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { edgesOf } from './segments.ts';

/** Natočení podhledu: podle nejdelší hrany, od −45° do 45°. */
export function turnOf(plan: readonly PlanePolygon[]): number {
  let best = { l: 0, a: 0 };
  for (const [a, b] of plan.flatMap((p) => edgesOf(p.outer))) {
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l > best.l + 1) best = { l, a: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  const q = Math.PI / 2;
  const turn = best.a - Math.round(best.a / q) * q;
  return Math.abs(turn) < 1e-6 ? 0 : turn;
}

/** Otočení bodu kolem počátku; nulové vrátí tentýž bod. */
export const turned = (a: number) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return a === 0 ? (p: Vec2) => p : (p: Vec2) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
};
