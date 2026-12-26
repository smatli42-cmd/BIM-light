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

const round = (p: Vec2) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });

/**
 * Zaoblené rohy po změně skříněk pod deskou (délka, hloubka, vložená skříňka): roh drží na témže vrcholu obrysu. Změní-li
 * se počet vrcholů, vezme nejbližší. Vrací model `after` s přepočtenými rohy.
 */
export function carryCorners(before: Model, after: Model): Model {
  const worktops = { ...after.worktops };
  for (const w of Object.values(after.worktops ?? {})) {
    const was = before.worktops?.[w.id];
    if (!was?.corners?.length) continue;
    const old = worktopCornerPoints(before, was);
    const now = worktopCornerPoints(after, w);
    const g = worktopGeometry(after, w);
    if (!g || !now.length) continue;
    const far = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y);
    const corners = old.flatMap((c, i) => {
      if (!c.radius) return [];
      const same = old.length === now.length ? now[i] : undefined;
      const to = same ?? [...now].sort((p, q) => far(p.at, c.at) - far(q.at, c.at))[0];
      return to ? [{ ...round(toLocal(g.axis, to.at)), radius: c.radius }] : [];
    });
    worktops[w.id] = { ...w, corners };
  }
  return { ...after, worktops };
}
