// Přetečení stupňů u stopy z čáry (kontrola kroku K1c): tětiva v obloucích (E8) přidá na konec čáry nejvýš
// ~20 mm, proto se přetečení hlásí až nad 25 mm – ne až nad čtvrtinu b, která by skryla skutečně chybějící stupeň.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { allStairs, stairGeometry } from './geometry.ts';

const P = 'navrh-schodiste-2 / K1c';

/** Rovné schodiště z ukázky (17 × 296 = 5 032 mm), čára kratší o `short` mm. */
function overflow(short: number): number {
  const ed = new Editor(buildSample(findSample('schodiste-rovne')!, sequentialIds()), {
    registry: createCoreRegistry(),
    newId: sequentialIds(9000),
  });
  const s = allStairs(ed.model)[0]!;
  const r = ed.execute('stair.update', {
    stairId: s.id,
    points: [
      { x: 900, y: 900 },
      { x: 5932 - short, y: 900 },
    ],
  });
  if (!r.ok) throw new Error(r.error.message);
  const g = stairGeometry(ed.model, allStairs(ed.model)[0]!);
  if (typeof g === 'string') throw new Error(g);
  return g.layout.overflow;
}

describe(`${P}: přetečení stupňů – mez 25 mm`, () => {
  it(`${P} E8: čára kratší o 15 mm (tětiva) – bez přetečení; o 40 mm – přetečení se ohlásí`, () => {
    expect(overflow(15)).toBe(0);
    expect(overflow(40)).toBeGreaterThan(0);
  });
});
