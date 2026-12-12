// Nábytek N1b: ořez dílce rovinou střechy (navrh-nabytek-na-miru 4, N1 – šikmina, vzor 3b).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { p3, prism } from '../stair/prism.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { RoofFace, ZPlane } from '../wall-roof/underside.ts';
import { clipBelow, clipBoxByRoof } from './clip.ts';

const box = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) => {
  const ring = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  return prism(
    ring.map((p) => p3(p, z0)),
    ring.map((p) => p3(p, z1)),
  );
};

const ring = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Plocha střechy – pás x0 … x1 přes celou hloubku dílce. */
const face = (x0: number, x1: number, pl: ZPlane): RoofFace => ({
  ...pl,
  roofId: 'r',
  polygon: ring(x0, -100, x1, 100),
});

const zMax = (faces: readonly (readonly Vec3[])[]) => Math.max(...faces.flat().map((p) => p.z));
const zMaxAt = (faces: readonly (readonly Vec3[])[], x: number) =>
  Math.max(
    ...faces
      .flat()
      .filter((p) => Math.abs(p.x - x) < 1e-6)
      .map((p) => p.z),
  );

/** Objem konvexního tělesa (divergence přes stěny s normálou ven). */
function volume(faces: readonly (readonly Vec3[])[]): number {
  let v = 0;
  for (const f of faces) {
    const a = f[0]!;
    for (let i = 1; i + 1 < f.length; i++) {
      const b = f[i]!;
      const c = f[i + 1]!;
      v +=
        (a.x * (b.y * c.z - b.z * c.y) - a.y * (b.x * c.z - b.z * c.x) + a.z * (b.x * c.y - b.y * c.x)) / 6;
    }
  }
  return v;
}

describe('navrh-nabytek-na-miru 4 / N1b: ořez dílce rovinou střechy', () => {
  it('N1b 1: dílec celý pod střechou zůstane beze změny', () => {
    const b = box(0, 0, 1000, 18, 0, 2000);
    const out = clipBelow(b, { a: 0, b: 0, c: 2500 });
    expect(out && volume(out)).toBeCloseTo(1000 * 18 * 2000, -2);
  });

  it('N1b 2: šikmina 45° seřízne horní roh bočnice – vršek klesá po sklonu, objem ubude o klín', () => {
    // Bočnice ve svislé rovině x–z (délka 1000 po x, výška 2000); střecha z = 2500 − x.
    const b = box(0, 0, 1000, 18, 0, 2000);
    const out = clipBelow(b, { a: -1, b: 0, c: 2500 })!;
    expect(zMaxAt(out, 0)).toBeCloseTo(2000);
    expect(zMaxAt(out, 1000)).toBeCloseTo(1500);
    // Ubraný klín: trojúhelník 500 × 500 / 2 × tloušťka 18.
    expect(volume(out)).toBeCloseTo(1000 * 18 * 2000 - 0.5 * 500 * 500 * 18, -1);
  });

  it('N1b 3: dílec celý nad střechou zmizí; sedlová střecha – každá polovina dílce pod svou rovinou', () => {
    expect(clipBelow(box(0, 0, 100, 100, 3000, 3100), { a: 0, b: 0, c: 2500 })).toBeNull();
    // Hřeben v x = 1000 (2500), okapy v x = 0 a 2000 (1500).
    const r = clipBoxByRoof(ring(0, 0, 2000, 18), 0, 3000, [
      face(-100, 1000, { a: 1, b: 0, c: 1500 }),
      face(1000, 2100, { a: -1, b: 0, c: 3500 }),
    ]);
    expect(r.cut).toBe(true);
    const all = r.pieces.flat();
    expect(zMax(all)).toBeCloseTo(2500);
    expect(zMaxAt(all, 0)).toBeCloseTo(1500);
    expect(zMaxAt(all, 2000)).toBeCloseTo(1500);
  });

  it('N1b 4: úžlabí – rovina platí jen nad svou plochou (kontrola rozdílu N1b), mimo střechu kvádr celý', () => {
    // Úžlabí v x = 1000 (2500), k okrajům střecha stoupá nad dílec (3500).
    const valley = [face(-100, 1000, { a: -1, b: 0, c: 3500 }), face(1000, 2100, { a: 1, b: 0, c: 1500 })];
    const r = clipBoxByRoof(ring(0, 0, 2000, 18), 0, 3000, valley);
    expect(r.cut).toBe(true);
    const all = r.pieces.flat();
    expect(zMaxAt(all, 0)).toBeCloseTo(3000);
    expect(zMaxAt(all, 2000)).toBeCloseTo(3000);
    expect(zMaxAt(all, 1000)).toBeCloseTo(2500);
    const out = clipBoxByRoof(ring(3000, 0, 3500, 18), 0, 3000, valley);
    expect(out).toMatchObject({ cut: false });
    expect(out.pieces).toHaveLength(1);
  });
});
