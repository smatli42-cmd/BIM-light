// Výměry podhledů pro výpis a rozpočet (návrh podhledů P8, kap. 6): čísla z makety, mez odečtu otvorů, dělení po místnostech.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { ceilingQuantitiesQuery } from '../queries/ceiling-quantities.ts';
import { buildSample } from '../samples/build.ts';
import { CEILING_FIXTURES } from '../samples/scenes-podhledy-zarizeni.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { scheduleToCsv } from '../schedule/csv.ts';
import { roundDecimals } from '../schedule/fields.ts';
import { CEILING_BUDGET } from '../schedule/source-ceilings.ts';
import { ceilingQuantities, levelAreas } from './quantities.ts';
import { solvedCeilings } from './solve.ts';
import { box, flat, living } from './testing.ts';

const P = 'navrh-podhledy P8';
const m2 = (v: number | undefined) => roundDecimals((v ?? 0) / 1e6, 2);
const m = (v: number | undefined) => roundDecimals((v ?? 0) / 1000, 2);

describe(`${P}: výpis podhledů`, () => {
  it(`${P}: obývák z makety dá výměry z oddílu 6`, () => {
    const model = buildSample(CEILING_FIXTURES, sequentialIds());
    const rows = ceilingQuantities(model, solvedCeilings(model));
    expect(rows.filter((r) => r.kind === 'level').map((r) => [r.level, m2(r.area)])).toEqual([
      ['+2,650', 18.84],
      ['+2,500', 8.7],
      ['+2,400', 5.4],
      ['+2,400', 1.62],
    ]);
    const edges = rows.filter((r) => r.kind === 'edge').map((r) => [r.mark, m(r.length), m2(r.area)]);
    expect(edges).toEqual([
      ['KL', 21.3, 4.37],
      ['Č', 5.1, 1.13],
      ['KZ', 7.2, 2.16],
    ]);
    const of = (kind: string) => rows.filter((r) => r.kind === kind);
    expect(of('led').map((r) => m(r.length))).toEqual([21.3]);
    expect(of('wall').map((r) => m(r.length))).toEqual([16.8]);
    expect(of('fixture').map((r) => [r.text.split(' ')[0], r.count])).toEqual([
      ['Bodovka', 7],
      ['Svítidlo', 2],
      ['Výustka', 1],
      ['Revizní', 1],
      ['Hlásič', 1],
    ]);
    const totals = ['area', 'faces'].map((k) => m2(of(k)[0]?.area));
    expect([...totals, of('pieces')[0]?.count]).toEqual([34.56, 7.66, 12]);
  });

  it(`${P}: tabulka pro rozpočet má čísla ve sloupcích a jde do CSV, podruhé po místnostech`, () => {
    const t = living();
    const [id = ''] = t.f.run('schedule.create', { ...CEILING_BUDGET, fields: [...CEILING_BUDGET.fields] });
    const def = () => t.f.model.schedules[id]!;
    expect(def().minOpeningArea).toBe(2);
    const csv = scheduleToCsv(computeSchedule(t.f.model, def())).split('\r\n');
    expect(csv[0]).toBe('Ozn.;Popis;Výška;Plocha (m²);Délka (m);Počet (ks)');
    expect(csv[1]).toBe('PO1;SDK hladký, základní;+2,650;18,84;;');
    expect(csv).toContain('KZ;Záclonový kaslík, výška 300;;2,16;7,20;');
    expect(csv).toContain(';Podhled celkem;;34,56;;');
    t.f.run('schedule.update', { scheduleId: id, groupBy: ['room'] });
    const rows = computeSchedule(t.f.model, def()).rows;
    expect(rows[0]).toMatchObject({ kind: 'group' });
    expect(rows.filter((r) => r.kind === 'total').map((r) => r.cells['area'])).toEqual([34.56, 7.66]);
  });
});

describe(`${P}: otvor v podhledu`, () => {
  const area = (t: ReturnType<typeof flat>, limit = 2) => {
    const [s] = solvedCeilings(t.f.model);
    return m2([...levelAreas(t.f.model, s!, limit).values()].reduce((a, b) => a + b, 0));
  };
  const own = (hole: ReturnType<typeof box>) => {
    const t = flat();
    t.add({ points: box(0, 0, 7200, 5000), holes: [hole], clearHeight: 2650 });
    return t;
  };

  it(`${P}: otvor 0,5 m² plochu nezmění, 2,5 m² ano; mez jde změnit`, () => {
    const small = own(box(1000, 1000, 2000, 1500));
    expect([area(small), area(small, 0)]).toEqual([36, 35.5]);
    const big = own(box(1000, 1000, 2000, 3500));
    expect([area(big), area(big, 3)]).toEqual([33.5, 36]);
    const just = own(box(1000, 1000, 2000, 3000));
    expect(area(just)).toBe(36);
  });

  it(`${P}: totéž platí pro otvor v desce nad místností a pro výřez zařízení`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    t.f.run('ceiling.addFixture', { storeyId: t.f.storeyId, kind: 'access', point: { x: 5000, y: 2500 } });
    expect([area(t), area(t, 0)]).toEqual([36, 35.84]);
    t.f.run('slabOpening.create', {
      storeyId: t.f.storeyId,
      slabIds: [t.slabId],
      outline: box(1000, 1000, 2000, 1500),
    });
    expect([area(t), area(t, 0)]).toEqual([36, 35.34]);
    t.f.run('slabOpening.create', {
      storeyId: t.f.storeyId,
      slabIds: [t.slabId],
      outline: box(3000, 1000, 4000, 3500),
    });
    expect(area(t)).toBe(33.5);
    const rows = ceilingQuantitiesQuery.run(t.f.model, { ceilingId }) as { kind: string; area?: number }[];
    expect(rows.find((r) => r.kind === 'area')?.area).toBe(33.5);
  });

  it(`${P}: poznámka o mezi je v tabulce jen tehdy, když se nějaký otvor neodečetl`, () => {
    const notes = (t: ReturnType<typeof flat>) => {
      const [id = ''] = t.f.run('schedule.create', { ...CEILING_BUDGET, fields: [...CEILING_BUDGET.fields] });
      return computeSchedule(t.f.model, t.f.model.schedules[id]!).notes ?? [];
    };
    expect(notes(own(box(1000, 1000, 2000, 1500))).at(-1)).toBe('Otvory do 2 m² se od plochy neodečítají.');
    expect(notes(own(box(1000, 1000, 2000, 3500)))).toHaveLength(1);
  });

  it(`${P}: prostup jinde v domě poznámku nepřidá a výpis na výkres má dál viditelnou plochu bez výřezů zařízení`, () => {
    const t = flat();
    t.add({ points: box(0, 0, 3000, 3000), clearHeight: 2650 });
    const { storeyId } = t.f;
    t.f.run('slabOpening.create', { storeyId, slabIds: [t.slabId], outline: box(5000, 1000, 6000, 1500) });
    const table = (p: object) => {
      const [id = ''] = t.f.run('schedule.create', { source: 'ceilings', name: 'Výpis', ...p });
      return computeSchedule(t.f.model, t.f.model.schedules[id]!);
    };
    expect(table({ fields: [...CEILING_BUDGET.fields] }).notes).toHaveLength(1);
    t.f.run('ceiling.addFixture', { storeyId, kind: 'access', point: { x: 1500, y: 1500 } });
    const [id = ''] = t.f.run('schedule.create', { source: 'ceilings', name: 'Na list' });
    expect(t.f.model.schedules[id]?.minOpeningArea).toBe(0);
    const sheet = table({});
    expect(sheet.rows.at(-1)?.cells['amount']).toBe('9,00 m²');
    expect(sheet.notes).toHaveLength(1);
  });

  it(`${P}: bouraný podhled se s novým nesčítá, má vlastní řádky`, () => {
    const t = flat();
    t.add({ points: box(0, 0, 3000, 3000), clearHeight: 2650 });
    t.add({ points: box(4000, 0, 6000, 2000), clearHeight: 2650, status: 'demolished' });
    const rows = ceilingQuantities(t.f.model, solvedCeilings(t.f.model)).filter((r) => r.kind === 'area');
    expect(rows.map((r) => [r.text, m2(r.area)])).toEqual([
      ['Podhled celkem', 9],
      ['Bourané: Podhled celkem', 4],
    ]);
  });
});
