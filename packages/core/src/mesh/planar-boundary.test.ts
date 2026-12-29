// Hranice pokryté oblasti u zvlněné sítě (docs/fronta-nalezu-2.md T1-1): úsečky se hledají v pruzích, ne každá
// s každou. Výsledek musí být týž a čas nesmí růst se čtvercem počtu přehybů.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { sphere } from '../testing/mesh-shapes.ts';
import { meshSilhouette, type MeshView, type TriMesh } from './index.ts';
import { regionLoops, type GridSeg } from './planar-boundary.ts';
import { extents, neighbours, stripes } from './segment-stripes.ts';

const T = 'fronta T1-1';
const front: MeshView = { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y };

/** Vymyšlená, ale pokaždé stejná čísla 0–1. */
function randoms(seed: number) {
  let k = seed;
  return () => (k = (k * 16807) % 2147483647) / 2147483647;
}

/** Koule se šumem ±`size` mm v každé souřadnici (jako sken). */
function noisyBall(segments: number, size: number): TriMesh {
  const next = randoms(1);
  const off = () => (next() - 0.5) * 2 * size;
  const ball = sphere(100, { x: 0, y: 0, z: 0 }, segments);
  return { ...ball, points: ball.points.map((p) => ({ x: p.x + off(), y: p.y + off(), z: p.z + off() })) };
}

const seg = (ax: number, ay: number, bx: number, by: number): GridSeg => ({ ax, ay, bx, by, m: 1 });

/** Dvojice úseček s překrytou obálkou (do jednoho dílku) – porovnáním každé s každou. */
const touching = (segs: readonly GridSeg[], i: number): number[] =>
  segs.flatMap((o, j) => {
    const s = segs[i]!;
    const apart = (a: number, b: number, c: number, d: number) =>
      Math.min(c, d) > Math.max(a, b) + 1 || Math.max(c, d) < Math.min(a, b) - 1;
    return j <= i || apart(s.ax, s.bx, o.ax, o.bx) || apart(s.ay, s.by, o.ay, o.by) ? [] : [j];
  });

describe(`${T}: silueta zvlněné sítě`, () => {
  it(`${T}: v pruzích se najdou tytéž dvojice jako porovnáním každé s každou`, () => {
    const next = randoms(5);
    const v = (size: number) => Math.floor(next() * size);
    for (const long of [3, 40, 900]) {
      const segs = Array.from({ length: 200 }, (_, i) => {
        const [x, y] = [v(1000), v(1000)];
        // Každá pátá svislá, každá sedmá přes celou výšku.
        return seg(x, i % 7 ? y : 0, i % 5 ? x + v(long) : x, i % 7 ? y + v(long) : 1000);
      }).sort((a, b) => Math.min(a.ax, a.bx) - Math.min(b.ax, b.bx));
      const [x, y] = [extents(segs, 'x'), extents(segs, 'y')];
      const rows = stripes(y);
      segs.forEach((_, i) => expect(neighbours(x, y, rows, i), `${long} / ${i}`).toEqual(touching(segs, i)));
    }
  });

  it(`${T}: čtverec s otvorem, překrytý a zkřížený čtverec dají správný obrys; nic nedá nic`, () => {
    const square = (x: number, y: number, a: number, dir = 1) => {
      const p = [
        [x, y],
        [x + a, y],
        [x + a, y + a],
        [x, y + a],
      ] as const;
      const ring = dir > 0 ? p : [...p].reverse();
      return ring.map((q, i) => seg(...q, ...ring[(i + 1) % 4]!));
    };
    const area = (segs: readonly GridSeg[]) =>
      regionLoops(segs)!.map((l) =>
        l.reduce(
          (s, [px, py], i) => s + (px * l[(i + 1) % l.length]![1] - l[(i + 1) % l.length]![0] * py) / 2,
          0,
        ),
      );
    expect(regionLoops([])).toEqual([]);
    expect(area([...square(0, 0, 100), ...square(20, 20, 30, -1)]).sort()).toEqual([-900, 10000]);
    expect(area([...square(0, 0, 100), ...square(50, 50, 100)])).toEqual([17500]);
    expect(area([...square(0, 0, 100), ...square(100, 0, 100)])).toEqual([20000]);
    expect(area([...square(0, 0, 100), ...square(0, 0, 100)])).toEqual([10000]);
  });

  it(`${T}: šum ±4 mm na tisících trojúhelníků je hotový v řádu sekund a dá jeden obrys`, () => {
    const m = noisyBall(120, 4);
    const from = Date.now();
    const s = meshSilhouette(m, front);
    const time = Date.now() - from;
    expect(s).toHaveLength(1);
    expect(s[0]!.holes).toHaveLength(0);
    expect(polygonsArea(s)).toBeGreaterThan(31_400);
    expect(polygonsArea(s)).toBeLessThan(Math.PI * 104 ** 2 * 1.02);
    // Porovnáním každé s každou desítky sekund; mez je volná kvůli pomalému počítači v CI.
    expect(time).toBeLessThan(10_000);
  });
});
