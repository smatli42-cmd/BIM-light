import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { slabCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { slabProjection } from '../section/projection.ts';
import { slabLevels } from '../slab/geometry.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture } from '../testing/fixture.ts';
import { flatRoofType } from './recipe.ts';

const N = 'STAV-plocha-strecha P1';

function roofWithDrain() {
  const f = fixture();
  const [id] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: flatRoofType(f),
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    topOffset: 3000,
  });
  f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
  return { f, slab: getSlab(f.model, id!) };
}

describe(`${N} 4: řez deskou se spádem`, () => {
  it(`${N} 4: řez přes vpusť – spádová vrstva proměnná (lichoběžníky), vrstvy pod ní rovné, nad ní šikmé`, () => {
    const { f, slab } = roofWithDrain();
    // Řez podél osy x přes vpusť (y = 4000).
    const frame = sectionFrame({
      points: [vec(-1000, 4000), vec(13000, 4000)],
      direction: 'left',
      depth: null,
    });
    const pieces = slabCut(f.model, slab, frame, null);
    expect(pieces).toHaveLength(4);
    const [plaster, rc, eps, gravel] = pieces.map((p) => polygonsArea(p.shapes));
    // Rovné vrstvy: plocha = délka × tloušťka.
    expect(plaster).toBeCloseTo(12000 * 10, -2);
    expect(rc).toBeCloseTo(12000 * 250, -2);
    // Spádová vrstva: 100 u vpusti, 220 na krajích (6 000 × 2 %), lineárně → průměr 160.
    expect(eps).toBeCloseTo(12000 * 160, -2);
    // Štěrk má stálou tloušťku, jen jde šikmo.
    expect(gravel).toBeCloseTo(12000 * 50, -2);
    const zs = pieces[3]!.shapes.flatMap((s) => s.outer.map((p) => p.y));
    const top = slabLevels(f.model, slab).top;
    expect(Math.max(...zs)).toBeCloseTo(top + 120);
    expect(Math.min(...zs)).toBeCloseTo(top - 50);
  });

  it(`${N} 4: pohled za řezem – obrys desky sahá do nejvyššího bodu skloněného povrchu`, () => {
    const { f, slab } = roofWithDrain();
    const frame = sectionFrame({
      points: [vec(-1000, -1000), vec(13000, -1000)],
      direction: 'left',
      depth: null,
    });
    const pr = slabProjection(f.model, slab, frame, null);
    const zs = pr!.shapes.flatMap((s) => s.outer.map((p) => p.y));
    expect(Math.max(...zs)).toBeCloseTo(slabLevels(f.model, slab).top + 120);
  });
});
