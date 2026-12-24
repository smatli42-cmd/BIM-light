// Pas procházející deskou (revize 24. 12., bod 24): beton v průniku patří pasu a z desky se odečte – stejně ve
// výkazu základů, výkazu desek, ve výkopu, v řezu i ve 3D.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { SLABS_SOURCE } from '../schedule/source-slabs.ts';
import { drawSection } from '../section/draw.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import type { Slab } from '../slab/types.ts';
import { foundationBill } from './bill.ts';
import { excavations } from './excavation.ts';
import { slabPartsOverFootings } from './slab-cuts.ts';

const N = 'revize 12-24 bod 24';

/** Dům z makety, horní líc pasů „spodek stěny“: bednění šířky 300 jde skrz desku (beton 150 + štěrk 150). */
function through() {
  const h = bareHouse();
  h.run('foundation.createUnderWalls', { bottom: -1300, top: { at: 'host', offset: 0 } });
  const slab = Object.values(h.model.elements).find((e): e is Slab => e.category === 'slab')!;
  return Object.assign(h, { slab });
}
// Ručně: deska 97,47 m² × 0,15 = 14,62 m³; bednění 49,55 m × 0,30 × 0,15 = 2,23 m³ v betonu i ve štěrku desky.
const LAYER = 14.62 - 2.23;

describe(N, () => {
  it(`${N}: výkaz základů i výkaz desek odečte průnik od desky`, () => {
    const h = through();
    const bill = foundationBill(h.model, () => true);
    expect.soft(bill.find((r) => r.element === 'základová deska')?.concrete).toBeCloseTo(LAYER, 1);
    expect.soft(bill.find((r) => r.element === 'štěrk pod deskou')?.base).toBeCloseTo(LAYER, 1);
    const def = Object.values(h.model.schedules).find((d) => d.source === 'slabs')!;
    const row = SLABS_SOURCE.rows(h.model, { ...def, itemize: true, groupBy: [] })[0];
    expect.soft(Number(row?.['volume'])).toBeCloseTo(2 * LAYER, 1);
    const pit = excavations(h.model).find((e) => e.kind === 'pit');
    expect.soft(pit?.structures).toBeCloseTo(LAYER, 1);
  });

  it(`${N}: tělesa desky (3D a IFC) mají stejný objem a v řezu deska končí u líce pasu`, () => {
    const h = through();
    const { slab } = h;
    const parts = slabPartsOverFootings(h.model, slab, [{ outer: slab.outline, holes: [] }]);
    const volume = parts.reduce((v, p) => v + polygonsArea(p.polygons) * (p.z1 - p.z0), 0) / 1e9;
    expect.soft(volume).toBeCloseTo(2 * LAYER, 1);
    const [id = ''] = h.run('section.create', {
      start: vec(3000, -2000),
      end: vec(3000, 10000),
      styleId: h.style('Projekt'),
      depth: 500,
    });
    const xs = drawSection(h.model, id).primitives.flatMap((p) =>
      p.source.elementId === slab.id && 'polygon' in p ? p.polygon.map((q) => q.x) : [],
    );
    // Celá deska v řezu by byla široká 7900; líce pasů obvodu ji zkrátí z obou stran o 300.
    const width = Math.max(...slab.outline.map((p) => p.y)) - Math.min(...slab.outline.map((p) => p.y));
    expect.soft(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(width - 600, 0);
  });

  it(`${N}: bouraný pas novou desku neubere – výkaz, tělesa ani řez`, () => {
    const h = through();
    const { slab } = h;
    const plan = [{ outer: slab.outline, holes: [] }];
    const [id = ''] = h.run('section.create', {
      start: vec(3000, -2000),
      end: vec(3000, 10000),
      styleId: h.style('Projekt'),
    });
    const old = Object.values(h.model.footings).map((x) => [x.id, { ...x, status: 'demolished' as const }]);
    const model = { ...h.model, footings: Object.fromEntries(old) };
    expect(slabPartsOverFootings(model, slab, plan)).toHaveLength(1);
    const xs = drawSection(model, id).primitives.flatMap((p) =>
      p.source.elementId === slab.id && 'polygon' in p ? p.polygon.map((q) => q.x) : [],
    );
    const ys = slab.outline.map((p) => p.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(Math.max(...ys) - Math.min(...ys), 0);
  });
});
