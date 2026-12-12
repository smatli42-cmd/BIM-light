// Průmět střechy za řezem (roof/projection.ts): těleso širší než čára řezu se ořízne krajem výkresu,
// ne „přimáčkne“ – jinak vzniknou šikmé čáry střechy přes celý pohled až k podlaze (připomínka uživatele
// 2026-12-12 k pohledu atypu A14).
import { describe, expect, it } from 'vitest';
import { sectionFrame } from '../section/frame.ts';
import { solidsSilhouette } from './projection.ts';

// Šikmá deska: v rovině řezu u = x, hloubka d = y; výška klesá doleva (z = 2000 + x).
const slab = (x0: number, x1: number) => {
  const pts = (dz: number) => [
    { x: x0, y: 1000, z: 2000 + x0 + dz },
    { x: x1, y: 1000, z: 2000 + x1 + dz },
    { x: x1, y: 3000, z: 2000 + x1 + dz },
    { x: x0, y: 3000, z: 2000 + x0 + dz },
  ];
  return { bottom: pts(0), top: pts(200) };
};

describe('průmět střechy za řezem', () => {
  it('roof/projection: těleso přesahující čáru řezu se ořízne – žádný bod pod skutečnou výškou desky', () => {
    // Řez od x = 0 do 1000, deska od x = −2000 do 3000 (výška 0 … 5200).
    const f = sectionFrame({
      points: [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
      ],
      direction: 'left',
      depth: 5000,
    });
    const part = f.parts[0]!;
    const sil = solidsSilhouette(f, part, [slab(-2000, 3000)])!;
    const pts = sil.shapes.flatMap((s) => [s.outer, ...s.holes]).flat();
    const us = pts.map((p) => p.x);
    expect(Math.min(...us)).toBeGreaterThanOrEqual(-1e-6);
    expect(Math.max(...us)).toBeLessThanOrEqual(1000 + 1e-6);
    // V u = 0 je spodek desky ve výšce 2000, v u = 1000 vrch 3200: nic níž ani výš.
    for (const p of pts) {
      const u = p.x;
      expect(p.y).toBeGreaterThanOrEqual(2000 + u - 1e-3);
      expect(p.y).toBeLessThanOrEqual(2200 + u + 1e-3);
    }
  });
});
