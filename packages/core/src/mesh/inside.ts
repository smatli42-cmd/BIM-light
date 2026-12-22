// Je bod uvnitř sítě? (STAV-tvary-3d H, B): svislý paprsek z bodu nahoru, výstupy z tělesa +1, vstupy −1. Znaménko
// (ne sudé / liché) snese i dva překrývající se pláště v jedné síti. Trojúhelníky jsou v půdorysu roztříděné do
// čtvercové sítě, takže dotaz projde jen pár z nich; tabulka se dělá jednou na síť.
import { at, eachTriangle, type TriMesh } from './types.ts';

export type InsideTest = (x: number, y: number, z: number) => boolean;

/** Posun paprsku (mm), aby nešel přesně hranou sítě – souměrné tvary mají body na kulatých číslech. */
const [JX, JY] = [1.37e-4, 2.11e-4];
/** Nejvíc dílků tabulky na stranu. */
const MAX_BINS = 64;

const TESTS = new WeakMap<TriMesh, InsideTest>();

/** Trojúhelníky s průmětem do půdorysu: [ax, ay, az, bx, by, bz, cx, cy, cz, plocha × 2]. */
function flatTriangles(m: TriMesh): number[][] {
  const out: number[][] = [];
  eachTriangle(m, (i, j, k) => {
    const [a, b, c] = [at(m.points, i), at(m.points, j), at(m.points, k)];
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(area) > 1e-9) out.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, area]);
  });
  return out;
}

/** Stoupá paprsek z bodu trojúhelníkem? +1 ven, −1 dovnitř, 0 mimo. */
function crossing(t: readonly number[], x: number, y: number, z: number): number {
  const [ax, ay, az, bx, by, bz, cx, cy, cz, area] = t as [
    ...[number, number, number, number, number],
    ...[number, number, number, number, number],
  ];
  const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
  if (u < 0) return 0;
  const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
  if (v < 0 || u + v > 1) return 0;
  return u * az + v * bz + (1 - u - v) * cz > z ? Math.sign(area) : 0;
}

function build(m: TriMesh): InsideTest {
  const tris = flatTriangles(m);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of m.points) {
    [x0, x1] = [Math.min(x0, p.x), Math.max(x1, p.x)];
    [y0, y1] = [Math.min(y0, p.y), Math.max(y1, p.y)];
  }
  const n = Math.max(1, Math.min(MAX_BINS, Math.ceil(Math.sqrt(tris.length))));
  const [sx, sy] = [n / (x1 - x0 || 1), n / (y1 - y0 || 1)];
  const cell = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  const bins = Array.from({ length: n * n }, (): number[][] => []);
  for (const t of tris) {
    const [ax, ay, , bx, by, , cx, cy] = t as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const [i0, i1] = [cell((Math.min(ax, bx, cx) - x0) * sx), cell((Math.max(ax, bx, cx) - x0) * sx)];
    const [j0, j1] = [cell((Math.min(ay, by, cy) - y0) * sy), cell((Math.max(ay, by, cy) - y0) * sy)];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) at(bins, j * n + i).push(t);
  }
  return (px, py, z) => {
    const [x, y] = [px + JX, py + JY];
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    let w = 0;
    for (const t of at(bins, cell((y - y0) * sy) * n + cell((x - x0) * sx))) w += crossing(t, x, y, z);
    return w > 0;
  };
}

/** Test „uvnitř“ uzavřené sítě; tabulka se staví při prvním dotazu. */
export function insideTest(m: TriMesh): InsideTest {
  let own = TESTS.get(m);
  if (!own) {
    let ready: InsideTest | null = null;
    own = (x, y, z) => (ready ??= build(m))(x, y, z);
    TESTS.set(m, own);
  }
  return own;
}
