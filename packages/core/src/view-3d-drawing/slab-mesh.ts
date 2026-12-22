// Pás tělesa (obrys s dírami vytažený do výšky) jako uzavřená síť trojúhelníků s normálami ven.
import type { Ring } from 'polygon-clipping';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Vec2 } from '../geometry/vec.ts';
import type { Slab } from '../solids-3d/slice.ts';

function points(r: Ring): Vec2[] {
  const [a, z] = [r[0], r[r.length - 1]];
  const open = a && z && r.length > 1 && a[0] === z[0] && a[1] === z[1] ? r.slice(0, -1) : r;
  return open.map(([x, y]) => ({ x, y }));
}

/** Dvojnásobek plochy se znaménkem: kladný = proti směru hodin. */
const area = (r: readonly Vec2[]) =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return s + p.x * q.y - q.x * p.y;
  }, 0);

export function slabMesh({ shape, z0, z1 }: Slab): number[] {
  const out: number[] = [];
  const put = (p: Vec2, z: number) => out.push(p.x, p.y, z);
  for (const poly of shape) {
    const [outer, ...holes] = poly.map(points);
    if (!outer) continue;
    const all = [outer, ...holes].flat();
    for (const tri of triangulateShape(outer, holes)) {
      const [p, q, r] = tri.map((i) => all[i] as Vec2) as [Vec2, Vec2, Vec2];
      const [u, v] = area([p, q, r]) > 0 ? [q, r] : [r, q];
      [p, u, v].forEach((x) => put(x, z1));
      [p, v, u].forEach((x) => put(x, z0));
    }
    [outer, ...holes].forEach((ring, k) => {
      const ccw = area(ring) > 0 === (k === 0);
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length] as Vec2;
        const [a, b] = ccw ? [p, q] : [q, p];
        for (const [at, z] of [
          [a, z0],
          [b, z0],
          [b, z1],
          [a, z0],
          [b, z1],
          [a, z1],
        ] as const)
          put(at, z);
      });
    });
  }
  return out;
}
