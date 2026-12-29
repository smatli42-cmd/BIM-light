// Uměle vyplněný projekt (format-plny.mjs): má opravdu všechna pole a ztráta v kterémkoli z nich se pozná.
import { describe, expect, it } from 'vitest';
import { filled, lostByMigration, variantsOf } from './format-plny.mjs';
import { shapeOf } from './format-tvar.mjs';
import { coverage } from './format-vzory.mjs';

const T = 'postup-ci-prepinace 8 / převody od vydání 1';
const shape = shapeOf();

describe(`${T}: projekt se všemi poli`, () => {
  it(`${T}: varianty dohromady vyplní každé pole formátu`, () => {
    const seen = new Set();
    for (let i = 0; i < variantsOf(shape); i++)
      for (const p of coverage(shape, filled(shape, i))) seen.add(p);
    expect(Object.keys(shape).filter((p) => !seen.has(p))).toEqual([]);
  });

  it(`${T}: krok, který zahodí nebo změní pole bez dat ve vzorech, se pozná`, () => {
    const run = (step) => lostByMigration(shape, { 1: step }, 1, 2).map((c) => c.path);
    expect(run((data) => data)).toEqual([]);
    expect(run(({ beamTypes: _gone, ...rest }) => rest)).toEqual(['beamTypes']);
    const turned = (data) => ({
      ...data,
      rooms: Object.fromEntries(Object.entries(data.rooms).map(([k, r]) => [k, { ...r, name: 'jiný' }])),
    });
    expect(run(turned)).toEqual(['rooms.*.name']);
  });
});
