// Zkušební sítě pro testy těles (navrh-3d-tvary T1): koule, mísa a prstenec z prstenců bodů. Osa svislá.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { outwardMesh, skin, type TriMesh } from '../mesh/index.ts';

/** Uzavřený profil [poloměr, výška] otočený kolem svislé osy v bodě c; `marks` = body profilu s vyznačenou hranou. */
export function turned(profile: readonly Vec2[], c: Vec3, n = 48, marks: readonly number[] = []): TriMesh {
  const points: Vec3[] = [];
  const poles = profile.map((q) => {
    if (q.x > 1e-9) return -1;
    points.push({ x: c.x, y: c.y, z: c.z + q.y });
    return points.length - 1;
  });
  const rings = Array.from({ length: n }, (_, k) => {
    const t = (2 * Math.PI * k) / n;
    return profile.map((q, i) => {
      if ((poles[i] as number) >= 0) return poles[i] as number;
      points.push({ x: c.x + q.x * Math.cos(t), y: c.y + q.x * Math.sin(t), z: c.z + q.y });
      return points.length - 1;
    });
  });
  const edges = marks.map((i) => [...rings, rings[0] as number[]].map((r) => r[i] as number));
  return outwardMesh({ points, triangles: skin(points, rings, 'wrap'), edges });
}

export const sphere = (r: number, c: Vec3, n = 48): TriMesh =>
  turned(
    Array.from({ length: n / 2 + 1 }, (_, i) => {
      const t = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return { x: i === 0 || i === n / 2 ? 0 : r * Math.cos(t), y: r * Math.sin(t) };
    }),
    c,
    n,
  );

/** Mísa R 100 × 100 se stěnou a dnem 20; vyznačený vnitřní okraj (bod 3) 20 mm pod horním. */
export const bowl = (c: Vec3): TriMesh =>
  turned(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 80, y: 80 },
      { x: 80, y: 20 },
      { x: 0, y: 20 },
    ],
    c,
    48,
    [3],
  );

/** Prstenec: kruh r kolem kružnice R. */
export const torus = (R: number, r: number, c: Vec3): TriMesh =>
  turned(
    Array.from({ length: 24 }, (_, i) => {
      const t = (2 * Math.PI * i) / 24;
      return { x: R + r * Math.cos(t), y: r * Math.sin(t) };
    }),
    c,
  );

/** Síť otočená o 90° kolem osy x (svislá osa → osa y): prstenec stojí čelem k ose y. */
export const upright = (m: TriMesh): TriMesh => ({
  ...m,
  points: m.points.map((p) => ({ x: p.x, y: -p.z, z: p.y })),
});
