// Zákon vrstev „končí u stěny“ (schválné chyby 30. 12. 2026): izolace střechy s přesahem pokryje právě půdorys
// domu mezi líci zdí – v nárožích, v úžlabí, u různých sklonů i u štítů.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { polygonArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';

const P = 'pokyn uživatele 2026-12-01 / přesah střechy: půdorys izolace';
const L = [vec(0, 0), vec(12000, 0), vec(12000, 6000), vec(6000, 6000), vec(6000, 11000), vec(0, 11000)];
const T = [vec(0, 0), vec(14000, 0), vec(14000, 6000), vec(9000, 6000), vec(9000, 10000), vec(5000, 10000), vec(5000, 6000), vec(0, 6000)]; // prettier-ignore
const RECT = [vec(0, 0), vec(10000, 0), vec(10000, 6000), vec(0, 6000)];

describe(P, () => {
  it.each([
    ['obdélník, valba', RECT, 'hip', []],
    ['obdélník, sedlo', RECT, 'gable', []],
    ['obdélník, valba s různými sklony', RECT, 'hip', [50, 25, 40, 30]],
    ['tvar L, valby', L, 'hip', []],
    ['tvar T, valby', T, 'hip', []],
  ] as [string, Vec2[], string, number[]][])(`${P} – %s`, (_name, outline, shape, slopes) => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape, slope: 35, overhang: 600 },
      ...{ outline, refOffset: 3000 },
    });
    for (const [edge, slope] of slopes.entries()) f.run('roof.setEdge', { roofId, indices: [edge], slope });
    const solids = roofSolidsCut(f.model, f.model.elements[roofId] as Roof).filter((s) => !s.rafter);
    const area = (layer: number) =>
      solids.filter((s) => s.layer === layer).reduce((t, s) => t + polygonArea([...s.bottom]), 0);
    // Spodní vrstva končí u stěny, krytina (poslední) jde až do přesahu.
    expect(area(0) / 1e6).toBeCloseTo(polygonArea(outline) / 1e6, 2);
    expect(area(Math.max(...solids.map((s) => s.layer)))).toBeGreaterThan(polygonArea(outline) * 1.1);
  });
});
