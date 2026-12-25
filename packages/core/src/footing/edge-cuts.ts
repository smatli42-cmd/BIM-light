// Dělení hran základů v půdorysu podle okolních obrysů (plan-lines.ts, hull-edges.ts).
import type { Vec2 } from '../geometry/index.ts';

/** Vůle při porovnání bodů a hran (mm). */
export const TOL = 0.05;

/** Kde se na úsečce a → b mění okolí: průsečíky s hranami a vrcholy ostatních obrysů na ní (parametr 0–1). */
export function cuts(a: Vec2, b: Vec2, others: readonly (readonly Vec2[])[]): number[] {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const len = Math.hypot(d.x, d.y);
  const out = [0, 1];
  const off = (p: Vec2) => ((p.x - a.x) * d.y - (p.y - a.y) * d.x) / len;
  const along = (p: Vec2) => ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (len * len);
  for (const r of others)
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length] as Vec2;
      const [op, oq] = [off(p), off(q)];
      if (Math.abs(op) < TOL) out.push(along(p));
      if (op * oq < 0) out.push(along(p) + ((along(q) - along(p)) * op) / (op - oq));
    });
  return [...new Set(out.filter((t) => t >= 0 && t <= 1))].sort((x, y) => x - y);
}
