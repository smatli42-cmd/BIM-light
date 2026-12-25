// Která strana zídky je níž a kudy vede její pata (navrh-teren 3.2: v terénu dvě hrany těsně vedle sebe).
import type { EdgePoint, EdgeVertex } from './edges.ts';
import type { PlaneHash } from './hash.ts';

type P3 = readonly [e: number, n: number, z: number];
export type Side = 'left' | 'right';

/** Jak daleko od zídky se okolní body berou (m). */
const REACH = 12;

/** Strana, kde okolní body leží níž než střed mezi hlavou a patou; bez bodů vpravo. */
export function lowSideOf(line: readonly EdgeVertex[], hash: PlaneHash<EdgePoint>): Side {
  const sum = { left: 0, right: 0 };
  const count = { left: 0, right: 0 };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as EdgeVertex, line[i] as EdgeVertex];
    if (a.z === null || a.low === null || b.z === null || b.low === null) continue;
    const [dx, dy] = [b.e - a.e, b.n - a.n];
    const len = Math.hypot(dx, dy);
    if (!len) continue;
    const mid = (a.z + a.low + b.z + b.low) / 4;
    for (const p of hash.near((a.e + b.e) / 2, (a.n + b.n) / 2, len / 2 + REACH)) {
      const [k, off] = [((p.e - a.e) * dx + (p.n - a.n) * dy) / len, (dx * (p.n - a.n) - dy * (p.e - a.e)) / len]; // prettier-ignore
      if (k < 0 || k > len || Math.abs(off) < 0.1 || Math.abs(off) > REACH) continue;
      const side = off > 0 ? 'left' : 'right';
      sum[side] += (p.z - mid) / Math.abs(off);
      count[side] += 1 / Math.abs(off);
    }
  }
  const [left, right] = [count.left ? sum.left / count.left : null, count.right ? sum.right / count.right : null]; // prettier-ignore
  if (left === null) return right === null || right <= 0 ? 'right' : 'left';
  if (right === null) return left <= 0 ? 'left' : 'right';
  return left < right ? 'left' : 'right';
}

/** Rovnoběžka s čárou; v lomu na ose úhlu, u ostrého rohu nejdál trojnásobek. */
export function offsetLine(line: readonly P3[], side: Side, by: number): P3[] {
  const s = side === 'left' ? 1 : -1;
  const normal = (i: number): readonly [number, number] | null => {
    const [a, b] = [line[i], line[i + 1]];
    if (!a || !b) return null;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return len ? [(-(b[1] - a[1]) / len) * s, ((b[0] - a[0]) / len) * s] : null;
  };
  const first = line[0] as P3;
  const last = line.at(-1) as P3;
  const closed = line.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01;
  return line.map((p, i): P3 => {
    const before = normal(i - 1) ?? (closed ? normal(line.length - 2) : null) ?? normal(i);
    const after = normal(i) ?? (closed ? normal(0) : null) ?? before;
    if (!before || !after) return p;
    const [x, y] = [before[0] + after[0], before[1] + after[1]];
    const size = Math.hypot(x, y);
    if (size < 1e-6) return [p[0] + before[0] * by, p[1] + before[1] * by, p[2]];
    const far = by / Math.max(size / 2, 1 / 3);
    return [p[0] + (x / size) * far, p[1] + (y / size) * far, p[2]];
  });
}
