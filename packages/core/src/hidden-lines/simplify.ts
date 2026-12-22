// Zjednodušení lomených čar: vynechá body, bez kterých se tvar nezmění o víc než toleranci.
import type { Vec2 } from '../geometry/index.ts';

/** Zjednodušení lomené čáry (Douglas–Peucker) mezi pevnými konci. */
export function simplify(pts: readonly Vec2[], tol: number): Vec2[] {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop() as [number, number];
    const [a, b] = [pts[i] as Vec2, pts[j] as Vec2];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l = Math.hypot(dx, dy);
    let [best, at] = [tol, -1];
    for (let k = i + 1; k < j; k++) {
      const p = pts[k] as Vec2;
      const d = l ? Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / l : Math.hypot(p.x - a.x, p.y - a.y);
      if (d > best) [best, at] = [d, k];
    }
    if (at < 0) continue;
    keep[at] = 1;
    stack.push([i, at], [at, j]);
  }
  return pts.filter((_, k) => keep[k]);
}

/** Zjednodušená uzavřená čára: drží bod nejdál od začátku a k němu nejvzdálenější, začátek jen když je to roh. */
export function simplifyRing(ring: readonly Vec2[], tol: number): Vec2[] {
  const farthest = (o: Vec2) =>
    ring.reduce(
      (m, p, i) => {
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        return d > m.d ? { d, i } : m;
      },
      { d: -1, i: 0 },
    ).i;
  const start = farthest(ring[0] as Vec2);
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  const half = (farthest(turned[0] as Vec2) - start + ring.length) % ring.length;
  const [there, back] = [turned.slice(0, half + 1), [...turned.slice(half), turned[0] as Vec2]];
  return [...simplify(there, tol).slice(0, -1), ...simplify(back, tol).slice(0, -1)];
}
