// Hřeben nižší střechy u mezištítu jde pod přesah vyšší střechy až ke stěně, ať je odskok vpředu, nebo vzadu
// (revize 12-29: délka hřebene je i délka hřebenáče a kóty, zkrácená o přesah by nikde nesvítila).
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { roofGeometry, type RoofGeometry } from './planes.ts';
import type { Roof } from './types.ts';

const gable = { kind: 'gable', slope: 45, overhang: 1000 };
const slope = (deg: number) => ({ kind: 'slope', slope: deg, overhang: 1000 });

/** Rozsahy hřebenů v x podle dvojice rovin. */
function ridges(outline: readonly (readonly [number, number])[], edges: readonly object[]) {
  const f = fixture();
  const [id = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', edges },
    outline: outline.map(([x, y]) => vec(x, y)),
  });
  const g = roofGeometry(f.model, f.model.elements[id] as Roof) as RoofGeometry;
  return Object.fromEntries(
    g.lines
      .filter((l) => l.kind === 'ridge')
      .map((l) => [l.planes.join('+'), [l.a.x, l.b.x].map(Math.round).sort((a, b) => a - b)]),
  );
}

it('navrh-strecha odskok: hřeben nižší střechy začíná u stěny x = 6000, ne až na konci přesahu 7000', () => {
  const front = ridges(
    [[0, 0], [6000, 0], [6000, 500], [12000, 500], [12000, 8000], [0, 8000]], // prettier-ignore
    [slope(45), gable, slope(30), gable, slope(45), gable],
  );
  expect(front).toEqual({ '0+4': [-1000, 7000], '2+4': [6000, 13000] });
  const back = ridges(
    [[0, 0], [12000, 0], [12000, 7500], [6000, 7500], [6000, 8000], [0, 8000]], // prettier-ignore
    [slope(45), gable, slope(30), gable, slope(45), gable],
  );
  expect(back).toEqual({ '0+4': [-1000, 7000], '0+2': [6000, 13000] });
});
