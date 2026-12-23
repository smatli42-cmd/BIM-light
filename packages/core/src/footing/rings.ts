// Úklid obrysů základů: společné hrany sousedních pasů musí mít stejné souřadnice, aby je sjednocení spojilo
// beze švu, a body na přímce se vynechají (obrys je pak čitelný pro kóty i pro AI).
import type { Vec2 } from '../geometry/index.ts';

const GRID = 1000;

/** Obrys přichycený na 0,001 mm. */
export const snapRing = (r: readonly Vec2[]): Vec2[] =>
  r.map((p) => ({ x: Math.round(p.x * GRID) / GRID + 0, y: Math.round(p.y * GRID) / GRID + 0 }));

/** Obrys bez dvojitých bodů a bodů na přímce mezi sousedy. */
export function cleanRing(r: readonly Vec2[]): Vec2[] {
  let out = r.filter((p, i) => {
    const q = r[(i + r.length - 1) % r.length] as Vec2;
    return Math.hypot(p.x - q.x, p.y - q.y) > 0.01;
  });
  for (let changed = true; changed && out.length > 3;) {
    const next = out.filter((p, i) => {
      const a = out[(i + out.length - 1) % out.length] as Vec2;
      const b = out[(i + 1) % out.length] as Vec2;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len > 0.01;
    });
    // Sousední body na přímce by se vynechaly naráz jen u zdegenerovaného obrysu – ten se nechá být.
    changed = next.length !== out.length && next.length >= 3;
    if (changed) out = next;
  }
  return out;
}

/** Délka uzavřeného obrysu (mm). */
export const ringLength = (r: readonly Vec2[]): number =>
  r.reduce((t, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return t + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);
