// Výkaz základů (docs/navrh-zaklady.md 3.11, maketa V1): beton v průniku jednou, přirážka do výkopu zvlášť.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { aiClient } from '../testing/ai-client.ts';

const N = 'navrh-zaklady Z1/8 výkaz';
type Cells = Record<string, string | number>;

function house() {
  const ai = aiClient(buildSample(findSample('zaklady') as Sample, sequentialIds()));
  const [id = ''] = ai.call<string[]>('schedule.create', { name: 'Výkaz základů', source: 'footings' });
  const table = () => computeSchedule(ai.model(), ai.model().schedules[id]!);
  const rows = () =>
    table()
      .rows.filter((r) => r.kind === 'item')
      .map((r) => r.cells as Cells);
  const row = (element: string) => rows().find((r) => r['element'] === element);
  return { ai, id, table, rows, row, typeId: Object.keys(ai.model().footingTypes)[0]! };
}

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
