// Výřez ve střeše v půdorysu končí na okraji střechy (nález ze složených vikýřů, 2. 1. 2027).
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { oddDormers } from '../samples/scenes-slozit-odchylky.ts';
import type { SampleContext } from '../samples/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { insideRoof } from './hole-plan.ts';
import { roofGeometry } from './planes.ts';
import type { Roof } from './types.ts';

const P = 'složit s odchylkami / výřez v půdorysu';
/** Body čar střechy jedné role v půdorysu. */
const linesOf = (f: Fixture, roofId: string, role: string) =>
  drawView(f.model, f.viewId).primitives.flatMap((p) =>
    p.kind === 'line' && p.source.elementId === roofId && p.source.role === role ? [...p.points] : [],
  );
const range = (ps: readonly Vec2[]) => [Math.min(...ps.map((p) => p.y)), Math.max(...ps.map((p) => p.y))];

function roofOf(f: Fixture, holeId: string): Roof {
  return f.model.elements[f.model.slabOpenings[holeId]!.hostIds[0]!] as Roof;
}

describe(P, () => {
  for (const key of ['facade', 'stair', 'wide'] as const)
    it(`${P}: „${key}“ po složení nepřečnívá přes okap hlavní střechy`, () => {
      const f = fixture();
      const d = oddDormers(f as unknown as SampleContext)[key];
      f.run('dormer.compose', { elementId: d.front, confirm: true });
      const main = roofOf(f, d.hole);
      const [e0, e1] = range(linesOf(f, main.id, 'okap')) as [number, number];
      const rim = linesOf(f, main.id, 'otvor ve střeše');
      expect(rim.length).toBeGreaterThan(0);
      const [h0, h1] = range(rim) as [number, number];
      expect(h0).toBeGreaterThanOrEqual(e0 - 1);
      expect(h1).toBeLessThanOrEqual(e1 + 1);
    });

  it(`${P}: nově založený vikýř v líci fasády má výřez jen po okap`, () => {
    const f = fixture();
    const typeId = Object.values(f.model.roofTypes)[0]!.id;
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId, shape: 'gable', slope: 35, refOffset: 1000 },
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 10000 } },
    });
    const own = { front: 'facade', along: 6000, width: 2600, frontHeight: 2700, eaveDistance: 0 };
    f.run('dormer.create', { roofId, edge: 0, ...own });
    const hole = Object.values(f.model.slabOpenings)[0]!.outline;
    const [e0] = range(linesOf(f, roofId, 'okap')) as [number, number];
    expect(range(hole)[0]).toBeLessThan(e0 - 1);
    expect(range(linesOf(f, roofId, 'otvor ve střeše'))[0]).toBeCloseTo(e0, 0);
  });

  it(`${P}: úsečka uvnitř střechy i přes hřeben zůstane vcelku, za okrajem se zkrátí nebo zmizí`, () => {
    const f = fixture();
    const main = roofOf(f, oddDormers(f as unknown as SampleContext).facade.hole);
    const planes = roofGeometry(f.model, main).planes.map((p) => p.polygon);
    const [y0, y1] = range(planes.flat()) as [number, number];
    const v = (y: number) => ({ x: 12000, y, z: 0 });
    expect(insideRoof(v(2000), v(16000), planes)).toEqual([[v(2000), v(16000)]]);
    const [cut] = insideRoof(v(y0 - 500), v(2000), planes);
    expect(cut?.[0].y).toBeCloseTo(y0, 3);
    expect(cut?.[1]).toEqual(v(2000));
    expect(insideRoof(v(y1 + 10), v(y1 + 900), planes)).toEqual([]);
    // Hrana výřezu přesně na okapu zůstane.
    const on = [
      { x: 8000, y: y0, z: 0 },
      { x: 9000, y: y0, z: 0 },
    ] as const;
    expect(insideRoof(on[0], on[1], planes)).toEqual([[...on]]);
  });
});
