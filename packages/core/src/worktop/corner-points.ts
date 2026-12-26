// Rohy pracovní desky, které jdou zaoblit (maketa-menu-nabytku, etapa 6): ostré vrcholy obrysu bez zaoblení a jejich dnešní
// poloměr. Bod je stejný, jaký bere příkaz worktop.setCorners.
import { toLocal } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from './geometry.ts';
import type { Worktop } from './types.ts';

export interface CornerPoint {
  readonly at: Vec2;
  /** 0 = ostrý. */
  readonly radius: number;
}

const NEAR = 1;
const STRAIGHT = 1e-3;

/** Vrchol, ve kterém se obrys opravdu láme. */
function bends(ring: readonly Vec2[], i: number): boolean {
  const n = ring.length;
  const [a, b, c] = [ring[(i + n - 1) % n], ring[i], ring[(i + 1) % n]] as [Vec2, Vec2, Vec2];
  const [p, q] = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y)];
  return Math.abs((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) > STRAIGHT * p * q;
}

export function worktopCornerPoints(m: Model, w: Worktop): CornerPoint[] {
  const { corners, ...plain } = w;
  const g = worktopGeometry(m, plain);
  if (!g) return [];
  return g.outline
    .flatMap((o) => o.outer.filter((_, i) => bends(o.outer, i)))
    .map((at) => {
      const q = toLocal(g.axis, at);
      const own = corners?.find((c) => Math.hypot(c.x - q.x, c.y - q.y) < NEAR);
      return { at, radius: own?.radius ?? 0 };
    });
}
