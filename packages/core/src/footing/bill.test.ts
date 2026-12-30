// Výkaz základů (docs/navrh-zaklady.md 3.11, maketa V1): beton v průniku jednou, přirážka do výkopu zvlášť.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { aiClient } from '../testing/ai-client.ts';
import { foundationBill } from './bill.ts';
import type { Footing } from './types.ts';

const N = 'navrh-zaklady Z1/8 výkaz';
type Cells = Record<string, string | number>;

function house() {
  const ai = aiClient(buildSample(findSample('zaklady') as Sample, sequentialIds()));
  const [id = ''] = ai.call<string[]>('schedule.create', {
    ...{ name: 'Výkaz základů', source: 'footings' },
    filter: { statuses: [] }, // i bourané (nový výkaz je sám nepočítá, návrhy 12-30 / B1)
  });
  const table = () => computeSchedule(ai.model(), ai.model().schedules[id]!);
  const rows = () =>
    table()
      .rows.filter((r) => r.kind === 'item')
      .map((r) => r.cells as Cells);
  const row = (element: string) => rows().find((r) => r['element'] === element);
  return { ai, id, table, rows, row, typeId: Object.keys(ai.model().footingTypes)[0]! };
}

/** Beton jednoho základu ve výkazu bez filtru (m³). */
const volumes = (m: Model) => (id: string) =>
  foundationBill(m, () => true)
    .filter((r) => r.id === id)
    .reduce((s, r) => s + (r.concrete ?? 0), 0);

describe(N, () => {
  it(`${N}: ukázkový dům dá řádky podle makety V1`, () => {
    const h = house();
    expect(h.row('základový pas obvodový')).toMatchObject({
      ...{ mark: 'Z1', count: 4, length: 38.72, size: '600 × 500', material: 'Beton prostý' },
    });
    expect(h.row('základový pas vnitřní')).toMatchObject({ count: 1, length: 10.53, concrete: 3.16 });
    expect(h.row('ztracené bednění')).toMatchObject({
      ...{ count: 5, length: 49.55, size: '300 × 500', formwork: 24.78 },
    });
    expect(h.row('základová deska')).toMatchObject({ mark: 'ZD1', concrete: 14.62, sides: 5.99 });
    expect(h.row('štěrk pod deskou')).toMatchObject({ size: 'tl. 150', base: 12.39 });
  });

  it(`${N}: beton pasů je 14,78 m³ i po řádcích, zaokrouhlení se nesčítá`, () => {
    const h = house();
    const sum = (list: Cells[], k: string) =>
      Math.round(list.reduce((t, r) => t + Number(r[k] ?? 0), 0) * 100) / 100;
    const strips = () => h.rows().filter((r) => r['mark'] === 'Z1');
    expect(sum(strips(), 'concrete')).toBe(14.78);
    h.ai.call('schedule.update', { scheduleId: h.id, itemize: true, groupBy: [] });
    expect(strips()).toHaveLength(10);
    expect([sum(strips(), 'concrete'), sum(strips(), 'formwork')]).toEqual([14.78, 24.78]);
  });

  it(`${N}: betonáž do výkopu připíše 3,5 % zvlášť a nepočítá bednění boků; objem se nezmění`, () => {
    const h = house();
    // Boky pasů: obvod sloučeného obrysu 97,30 m × 0,5 m.
    const before = h.rows().filter((r) => r['mark'] === 'Z1');
    expect(before.reduce((t, r) => t + Number(r['sides'] ?? 0), 0)).toBeCloseTo(48.65, 2);
    expect(before.every((r) => !r['pitExtra'])).toBe(true);
    h.ai.call('footingType.update', { typeId: h.typeId, pour: 'pit' });
    const after = h.rows().filter((r) => r['mark'] === 'Z1');
    expect(after.reduce((t, r) => t + Number(r['pitExtra'] ?? 0), 0)).toBeCloseTo(0.52, 2);
    expect(after.every((r) => !r['sides'])).toBe(true);
    expect(after.map((r) => r['concrete'])).toEqual(before.map((r) => r['concrete']));
  });

  it(`${N}: různě hluboké pasy – styk betonu uvnitř není bednění`, () => {
    const h = house();
    const t = h.ai.model().footingTypes[h.typeId]!;
    // Celý pas z betonu 400 mm: obvod −0,300 až −1,300, střední jen do −0,800.
    const part = { name: 'Pas', materialId: t.parts[1]!.materialId, width: { fixed: 400 }, height: 'rest' };
    h.ai.call('footingType.update', { typeId: t.id, parts: [part] });
    const { footings } = h.ai.call<{ footings: { id: string; wallPlace: string }[] }>('foundation.list');
    const middle = footings.find((f) => f.wallPlace === 'střední')!;
    h.ai.call('footing.update', { footingIds: [middle.id], bottom: -800 });
    // Obvod 77,44 m po celé výšce; v horní půlce navíc střední pas 2 × 10,73 bez dvou styků po 0,40.
    const strips = h.rows().filter((r) => r['mark'] === 'Z1');
    expect(strips.reduce((s, r) => s + Number(r['sides'] ?? 0), 0)).toBeCloseTo(77.44 + 20.66 / 2, 1);
  });

  it(`${N}: bouraný pas se nesečte s novým do jednoho řádku`, () => {
    const h = house();
    const { footings } = h.ai.call<{ footings: { id: string; wallPlace: string }[] }>('foundation.list');
    const west = footings.find((f) => f.wallPlace === 'západní')!;
    const m = h.ai.model();
    const old = { ...m.footings[west.id]!, status: 'demolished' as const };
    const rows = computeSchedule(
      { ...m, footings: { ...m.footings, [old.id]: old } },
      m.schedules[h.id]!,
    ).rows;
    const outer = rows.filter((r) => r.cells['element'] === 'základový pas obvodový').map((r) => r.cells);
    expect(outer.map((r) => [r['status'], r['count']]).sort()).toEqual([
      ['bourání', 1],
      ['nový', 3],
    ]);
  });

  it('fronta R2812-6: pas kreslený čarou přes jiný pas téhož směru nemá roh a místo se počítá jednou', () => {
    const h = house();
    const storeyId = Object.keys(h.ai.model().storeys)[0];
    const path = { kind: 'line', start: { x: 0, y: -8000 }, end: { x: 5000, y: -8000 } };
    const [made = ''] = h.ai.call<string[]>('footing.create', { storeyId, typeId: h.typeId, path });
    const m = h.ai.model();
    /** Objem pasů kreslených čarou rovnoběžně s osou x (od, do); příkaz totožný pas nezaloží, starší soubor ho mít může. */
    const total = (...lines: [number, number][]) => {
      const list = lines.map(([a, b], k) => ({
        ...m.footings[made]!,
        id: `pas-${k}`,
        place: {
          on: 'line',
          width: m.footings[made]!.place.on === 'line' ? m.footings[made]!.place.width : 0,
          path: { kind: 'line', start: { x: a, y: -8000 }, end: { x: b, y: -8000 } },
        },
      })) as Footing[];
      const of = volumes({ ...m, footings: Object.fromEntries(list.map((x) => [x.id, x])) });
      return list.reduce((sum, x) => sum + of(x.id), 0);
    };
    const [one, long] = [total([0, 5000]), total([0, 8000])];
    expect(one).toBeGreaterThan(1);
    expect.soft(total([0, 5000], [0, 5000]), 'totožné').toBeCloseTo(one, 3);
    expect.soft(total([0, 5000], [5000, 0]), 'totožné obráceně').toBeCloseTo(one, 3);
    expect.soft(total([0, 5000], [0, 5000], [0, 5000]), 'tři totožné').toBeCloseTo(one, 3);
    expect.soft(total([0, 5000], [0, 8000]), 'delší ze stejného bodu').toBeCloseTo(long, 3);
    expect.soft(total([0, 5000], [5000, 8000]), 'navazující').toBeCloseTo(long, 3);
  });

  it('fronta ZAK-1: pas na místě bouraného nebo variantního má celý objem, ať je v seznamu dřív kterýkoli', () => {
    const h = house();
    const storeyId = Object.keys(h.ai.model().storeys)[0];
    const [id = ''] = h.ai.call<string[]>('footing.create', {
      ...{ storeyId, typeId: h.typeId },
      path: { kind: 'line', start: { x: 0, y: -8000 }, end: { x: 5000, y: -8000 } },
    });
    const m = h.ai.model();
    const strip = m.footings[id]!;
    const variant = (variantId: string) => ({ kind: 'variant' as const, setId: 'S', variantId });
    /** Beton obou pasů, když `first` je v seznamu před `second`. */
    const pair = (first: Partial<Footing>, second: Partial<Footing>) => {
      const list = [
        { ...strip, id: 'a', ...first },
        { ...strip, id: 'b', ...second },
      ];
      const of = volumes({ ...m, footings: Object.fromEntries(list.map((x) => [x.id, x])) });
      return [of('a'), of('b')].map((v) => Math.round(v * 100) / 100);
    };
    const alone = Math.round(volumes(m)(id) * 100) / 100;
    expect(alone).toBeGreaterThan(1);
    const old = { status: 'demolished' as const };
    expect.soft(pair(old, {}), 'bouraný, nový').toEqual([alone, alone]);
    expect.soft(pair({}, old), 'nový, bouraný').toEqual([alone, alone]);
    expect.soft(pair({ variant: variant('A') }, {}), 'varianta, hlavní').toEqual([0, alone]);
    expect.soft(pair({}, { variant: variant('A') }), 'hlavní, varianta').toEqual([alone, 0]);
    expect
      .soft(pair({ variant: variant('A') }, { variant: variant('B') }), 'dvě varianty')
      .toEqual([alone, alone]);
  });

  it(`${N}: štěrkový podsyp jako část pasu není beton`, () => {
    const h = house();
    const t = h.ai.model().footingTypes[h.typeId]!;
    const gravel = Object.values(h.ai.model().materials).find((m) => m.name === 'Štěrk')!.id;
    const bed = { name: 'Podsyp', materialId: gravel, width: { fixed: 600 }, height: 100 };
    h.ai.call('footingType.update', { typeId: t.id, parts: [...t.parts, bed] });
    expect(h.row('podsyp')).toMatchObject({ base: 2.96, count: 5 });
    const total = h.ai.call<{ total: { concrete: number } }>('foundation.list').total;
    const billed = h.rows().filter((r) => r['mark'] === 'Z1');
    expect(billed.reduce((s, r) => s + Number(r['concrete'] ?? 0), 0)).toBeCloseTo(total.concrete, 2);
  });
});
