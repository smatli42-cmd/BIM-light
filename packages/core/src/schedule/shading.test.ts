// Výpis stínění a sloupec Stínění ve výpisu oken (docs/navrh-venkovni-zaluzie.md, Kresba a výpis).
import { describe, expect, it } from 'vitest';
import { parseProject, serializeProject } from '../persistence/index.ts';
import { shadingSetup } from '../testing/shading-fixture.ts';
import { computeSchedule } from './compute.ts';

const T = 'návrh venkovních žaluzií / výpis stínění';

const table = (s: ReturnType<typeof shadingSetup>) => {
  const [id] = s.f.run('schedule.create', { name: 'Výpis stínění', source: 'shading' });
  return computeSchedule(s.f.model, s.f.model.schedules[id as string]!).rows.filter((r) => r.kind === 'item');
};

describe(T, () => {
  it(`${T}: značka, druh, objednací míra, plocha, kastlík, lišty, barva, ovládání a počet`, () => {
    const s = shadingSetup();
    expect(table(s)).toEqual([]);
    s.shade({ kind: 'Z-90' });
    expect(table(s).map((r) => r.cells)).toMatchObject([
      {
        ...{ mark: 'O1', kind: 'žaluzie Z-90', size: '1400 × 1685', area: 2.36, box: '1430 × 250 × 130' },
        ...{ mount: 'za obkladem', rails: 'přiznané', color: 'RAL 9006', control: 'motor', count: 1 },
      },
    ]);
  });

  it(`${T}: stejné kusy sečte, jiná lamela je zvlášť; výpis oken má sloupec Stínění`, () => {
    const s = shadingSetup();
    const [b, c] = [5000, 6700].map(
      (x) => s.f.run('window.place', { wallId: s.w, typeId: s.t, offset: x - 300, sill: 100 })[0] as string,
    );
    // Nová okna stejně otočená jako první: izolace na vnější straně.
    const side = (id: string) => s.f.model.openings[id]?.fill?.openSide;
    const turned = [b, c].filter((id) => side(id as string) !== s.op().fill?.openSide);
    if (turned.length) s.f.run('opening.flipFill', { openingIds: turned, side: true });
    s.f.run('window.setShading', { typeId: s.t, shading: { kind: 'Z-90' } });
    s.f.run('window.setShading', { openingIds: [c], shading: { kind: 'C-80' } });
    expect(
      table(s)
        .map((r) => [r.cells['kind'], r.cells['count']])
        .sort(),
    ).toEqual([
      ['žaluzie C-80', 1],
      ['žaluzie Z-90', 2],
    ]);
    s.f.run('window.setShading', { openingIds: [b], shading: null });
    const [id] = s.f.run('schedule.create', {
      ...{ name: 'Okna', source: 'windows', fields: ['tag', 'shading'], groupBy: [], itemize: true },
    });
    const rows = computeSchedule(s.f.model, s.f.model.schedules[id as string]!).rows;
    const cells = rows.filter((r) => r.kind === 'item').map((r) => r.cells['shading']);
    expect(cells.sort()).toEqual(['', 'žaluzie C-80', 'žaluzie Z-90']);
  });

  it(`${T}: soubor s výpisem stínění se uloží a znovu otevře beze ztráty`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    s.f.run('schedule.create', { name: 'Výpis stínění', source: 'shading' });
    s.f.run('schedule.create', { name: 'Okna', source: 'windows', fields: ['tag', 'shading'] });
    const loaded = parseProject(serializeProject(s.f.model));
    if (!loaded.ok) throw new Error(loaded.error);
    const back = loaded.model;
    expect(back.schedules).toEqual(s.f.model.schedules);
    expect(back.openings).toEqual(s.f.model.openings);
    const tables = (m: typeof back) => Object.values(m.schedules).map((d) => computeSchedule(m, d));
    expect(tables(back)).toEqual(tables(s.f.model));
    expect(Object.values(back.schedules).map((d) => d.source)).toContain('shading');
  });
});
