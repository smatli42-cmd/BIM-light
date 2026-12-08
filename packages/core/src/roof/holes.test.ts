import { plainGraphics } from '../style/items/plain.ts';
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { cutRoofSolids, insideHole } from './holes.ts';
import { outsideHole } from './hole-rims.ts';
import { drawRoof } from './draw.ts';
import type { Vec3 } from '../covering/frame.ts';

const P = 'základ 19 / otvor ve střeše';

const sq = (a: number, b: number, z: number): Vec3[] => [
  { x: a, y: a, z },
  { x: b, y: a, z },
  { x: b, y: b, z },
  { x: a, y: b, z },
];
const area = (pts: readonly Vec3[]) => Math.abs(signedArea(pts.map((p) => ({ x: p.x, y: p.y }))));

describe(`${P}`, () => {
  it(`${P}: těleso vrstvy bez otvoru = kusy se stejným počtem vrcholů spodku a vršku, plocha bez otvoru`, () => {
    const solid = { bottom: sq(0, 1000, 0), top: sq(0, 1000, 100) };
    const hole = [
      { x: 400, y: 400 },
      { x: 600, y: 400 },
      { x: 600, y: 600 },
      { x: 400, y: 600 },
    ];
    const pieces = cutRoofSolids([solid], [hole]);
    expect(pieces.length).toBe(4);
    expect(pieces.every((p) => p.bottom.length === p.top.length)).toBe(true);
    expect(pieces.reduce((s, p) => s + area(p.top), 0)).toBeCloseTo(1e6 - 4e4, 3);
    expect(insideHole(hole, { x: 500, y: 500 })).toBe(true);
    // Těleso mimo otvor zůstane celé.
    expect(cutRoofSolids([{ bottom: sq(2000, 3000, 0), top: sq(2000, 3000, 100) }], [hole])).toHaveLength(1);
  });

  it(`${P}: úsečka přes otvor se rozdělí na části mimo otvor`, () => {
    const hole = [
      { x: 400, y: 400 },
      { x: 600, y: 400 },
      { x: 600, y: 600 },
      { x: 400, y: 600 },
    ];
    const parts = outsideHole({ x: 0, y: 500 }, { x: 1000, y: 500 }, hole);
    expect(parts.map(([a, b]) => [a.x, b.x])).toEqual([
      [0, 400],
      [600, 1000],
    ]);
  });

  it(`${P} / scéna vikyr: půdorys střechy kreslí obrys otvoru vikýře (role „otvor ve střeše“)`, () => {
    const m = buildSample(findSample('vikyr')!, sequentialIds());
    const roof = Object.values(m.elements).find((e) => e.category === 'roof' && !e.generator);
    if (roof?.category !== 'roof') throw new Error('střecha');
    const g = { visible: true, projectionPen: 1, cutPen: 3, lineColor: '#000', lineType: 'solid' } as never;
    const prims = drawRoof(m, roof, 1000, plainGraphics(g));
    expect(prims.filter((p) => p.source?.role === 'otvor ve střeše').length).toBeGreaterThanOrEqual(8);
  });
});
