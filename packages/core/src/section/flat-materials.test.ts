// Stejný materiál desek a střech je v řezu jedna plocha (nálezy ze skutečného projektu 30. 12. 2026; Archicad –
// stejný stavební materiál se spojí): dva stropy na sraz, strop překrytý se střechou, střecha rozdělená otvorem.
import { describe, expect, it } from 'vitest';
import { polygonsArea, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofCut } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { slabCut } from './cut.ts';
import { drawSection } from './draw.ts';
import { effectiveFrame } from './frame.ts';
import { joinSectionCuts } from './joins.ts';
import type { Slab } from '../slab/types.ts';

const P = 'nálezy z praxe 30. 12. 2026 / řez: stejný materiál';

function house(slope = 45) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope, refOffset: 2200 },
    ...{ rect: { a: vec(0, 0), b: vec(10000, 8000) }, overhang: 0 },
  });
  const ceiling = (x0: number, x1: number, y0: number, y1: number, topOffset: number) =>
    f.run('slab.create', {
      ...{ storeyId: f.storeyId, typeId: 'slab-type-ceiling-attic', topOffset, slabFunction: 'ceiling' },
      rect: { a: vec(x0, y0), b: vec(x1, y1) },
    })[0] ?? '';
  const section = (a: [number, number], b: [number, number]) =>
    f.run('section.create', { start: vec(...a), end: vec(...b) })[0] ?? '';
  return { f, roofId, ceiling, section };
}
const lines = (m: Model, id: string) =>
  drawSection(m, id).primitives.flatMap((p) =>
    p.kind === 'line' ? p.points.slice(1).map((q, i) => [p.points[i]!, q] as const) : [],
  );

describe(P, () => {
  it(`${P}: dva stropy stejné skladby na sraz bez svislé čáry; stávající a nový ji mají`, () => {
    const { f, ceiling, section } = house();
    const [a, b] = [ceiling(0, 5000, 2500, 5500, 4000), ceiling(5000, 10000, 2500, 5500, 4000)];
    const id = section([-1000, 4000], [11000, 4000]);
    const across = (m: Model) =>
      lines(m, id).filter(([p, q]) => Math.abs(p.x - 6000) < 1 && Math.abs(q.x - 6000) < 1);
    expect(across(f.model)).toHaveLength(0);
    const old = { ...f.model.elements[a]!, status: 'existing' as const };
    expect(across({ ...f.model, elements: { ...f.model.elements, [a]: old } }).length).toBeGreaterThan(0);
    expect(b).not.toBe('');
  });

  it(`${P}: překrytá vata stropu a střechy se spojí – plochy se v řezu nepřekrývají`, () => {
    const { f, roofId, ceiling, section } = house();
    const slabId = ceiling(0, 10000, 1500, 6500, 4000);
    const id = section([3000, -1000], [3000, 9000]);
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[id]!);
    const items = [
      { elementId: roofId, pieces: roofCut(f.model, f.model.elements[roofId] as Roof, frame, null) },
      { elementId: slabId, pieces: slabCut(f.model, f.model.elements[slabId] as Slab, frame, null) },
    ];
    const wool = (list: typeof items) =>
      list.map((x) => x.pieces.filter((p) => p.core).flatMap((p) => [...p.shapes]));
    const overlap = ([a = [], b = []]: PlanePolygon[][]) =>
      polygonsArea(a) + polygonsArea(b) - polygonsArea(unionAll(a, b));
    expect(overlap(wool(items))).toBeGreaterThan(10000);
    expect(overlap(wool(joinSectionCuts(f.model, items)))).toBeLessThan(10);
  });

  it(`${P}: konec otvoru přesně v líci příčky – vrstva střechy se nerozpadne na kusy ani nemá vlasovou díru`, () => {
    for (const slope of [22, 30, 45]) {
      const { f, roofId, ceiling, section } = house(slope);
      const walls = [3000, 6000].map((x) =>
        f.line(vec(x, 0), vec(x, 8000), { typeId: f.type('Příčka 125') }),
      );
      f.run('wall.attachRoof', { wallIds: walls, roofId });
      for (const [a, b] of [
        [0, 2875],
        [3000, 5875],
        [6000, 10000],
      ] as const)
        f.run('slab.joinRoof', { slabId: ceiling(a, b, 3000, 5000, 3400), roofId });
      const xs = [1000, 2900, 2937, 3000, 4000, 5900];
      const ids = xs.map((x) => section([x, -1000], [x, 9000]));
      const flat = ceiling(0, 10000, 0, 8000, -3000);
      const outline = [vec(3000, 1200), vec(5875, 1200), vec(5875, 1728), vec(3000, 1728)];
      const [hole = ''] = f.run('slabOpening.create', {
        storeyId: f.storeyId,
        outline,
        slabIds: [flat],
      });
      const o = { ...f.model.slabOpenings[hole]!, hostIds: [roofId] };
      const m = { ...f.model, slabOpenings: { [hole]: o } };
      ids.forEach((id, i) => {
        const frame = effectiveFrame(m.sectionPresets, m.sections[id]!);
        const parts = roofCut(m, m.elements[roofId] as Roof, frame, null);
        for (const p of parts) {
          expect(p.shapes.length).toBeLessThanOrEqual(xs[i] === 4000 ? 2 : 1);
          expect(p.shapes.every((s) => s.holes.length === 0 && s.outer.length <= 6)).toBe(true);
        }
      });
    }
  });
});
