import { describe, expect, it } from 'vitest';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { MultiPolygon } from 'polygon-clipping';
import { hasCurve, smoothNormals } from './normals.ts';

/** Plášť hranolu z obrysu (jen boky, výška 1). */
function mantle(pts: [number, number][]): BufferGeometry {
  const pos: number[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    pos.push(a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], 1, a[0], a[1], 0, b[0], b[1], 1, a[0], a[1], 1);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
}

const circle = (n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)]);

/** Normály všech výskytů vrcholu (x, y, 0). */
function normalsAt(g: BufferGeometry, x: number, y: number): number[][] {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const out: number[][] = [];
  for (let i = 0; i < p.count; i++)
    if (Math.abs(p.getX(i) - x) < 1e-6 && Math.abs(p.getY(i) - y) < 1e-6 && p.getZ(i) === 0)
      out.push([n.getX(i), n.getY(i), n.getZ(i)]);
  return out;
}

describe('připomínka uživatele 2026-11-30 (okna 6): oblouk ve 3D hladce stínovaný, rohy ostré', () => {
  it('dílky oblouku sdílí ve společném vrcholu jednu normálu', () => {
    const g = smoothNormals(mantle(circle(32)));
    const ns = normalsAt(g, 1, 0);
    expect(ns.length).toBeGreaterThan(1);
    for (const n of ns) {
      expect(n[0]).toBeCloseTo(1, 2);
      expect(n[1]).toBeCloseTo(0, 2);
      expect(n[0]).toBeCloseTo(ns[0]![0]!, 5);
      expect(n[1]).toBeCloseTo(ns[0]![1]!, 5);
    }
  });

  it('roh krabice zůstane ostrý (dvě různé normály)', () => {
    const g = smoothNormals(
      mantle([
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]),
    );
    const ns = normalsAt(g, 1, 0).map((n) => n.map((v) => Math.round(v)).join(','));
    expect(new Set(ns).size).toBe(2);
  });

  it('hladké normály jen pro pásy s obloukem', () => {
    const square: MultiPolygon = [
      [
        [
          [0, 0],
          [1000, 0],
          [1000, 1000],
          [0, 1000],
          [0, 0],
        ],
      ],
    ];
    expect(hasCurve(square)).toBe(false);
    expect(hasCurve([[circle(48).map(([x, y]) => [x * 1000, y * 1000] as [number, number])]])).toBe(true);
  });
});
