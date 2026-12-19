// Legenda dílců nábytku (návrh nábytku N2, vzor kap. 3a; E3 legenda): výkaz ze zdroje cabinet-parts po
// skupinách dílců s materiálem, dekorem a hranou, kování samostatně; seznam dílců = tentýž zdroj po kusech.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import { cabinetLegendDef } from './source-cabinets.ts';

const P = 'navrh-nabytek-na-miru 3a / E3 legenda dílců';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 800,
    height: 2000,
    depth: 600,
    plinth: 80,
    shelves: 3,
    doors: 2,
  });
  f.run('cabinet.setSpace', {
    cabinetId: id as string,
    path: [],
    handle: { template: 'handleBar', params: { length: 160 } },
  });
  return { f, id: id as string };
}

describe('E3 – legenda dílců nábytku', () => {
  it(`${P}: po skupinách – korpus a záda, dvířka, sokl, police, kování; počty dílců sedí`, () => {
    const { f } = scene();
    const [sid] = f.run('schedule.create', cabinetLegendDef());
    const t = computeSchedule(f.model, f.model.schedules[sid as string]!);
    const items = t.rows.filter((r) => r.kind === 'item').map((r) => r.cells);
    const groups = [...new Set(items.map((r) => r['group']))];
    expect(groups).toEqual([
      '1 korpus a záda',
      '2 dvířka a čela',
      '3 sokl a dolištování',
      '4b police nastavitelné (na kolících)',
      '6 kování',
    ]);
    const doors = items.find((r) => r['group'] === '2 dvířka a čela')!;
    expect(doors['count']).toBe(2);
    expect(doors['legend']).toContain('LTD');
    const fit = items.filter((r) => r['group'] === '6 kování').map((r) => [r['legend'], r['count']]);
    expect(fit).toContainEqual(['Madlo rozteč 160 mm', 2]);
    // 3 nastavitelné police × 4 kolíky (připomínka uživatele – police 2).
    expect(fit).toContainEqual(['Kolík police Ø 5 mm (řada děr po 32 mm)', 12]);
  });

  it(`připomínka uživatele (police 2): pevná police je v legendě zvlášť od nastavitelných a nemá kolíky`, () => {
    const { f, id } = scene();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 0 });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', count: 2 });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], shelves: 1 });
    const [sid] = f.run('schedule.create', cabinetLegendDef());
    const t = computeSchedule(f.model, f.model.schedules[sid as string]!);
    const items = t.rows.filter((r) => r.kind === 'item').map((r) => r.cells);
    const count = (g: string) =>
      items.filter((r) => r['group'] === g).reduce((a, r) => a + Number(r['count']), 0);
    expect(count('4a police pevné')).toBe(1);
    expect(count('4b police nastavitelné (na kolících)')).toBe(1);
    expect(items.find((r) => String(r['legend']).startsWith('Kolík'))?.['count']).toBe(4);
  });

  it(`${P}: dekor z palety na dvířkách – v legendě zvlášť řádek s dekorem ořech`, () => {
    const { f, id } = scene();
    f.run('cabinet.paint', { cabinetId: id, decor: 'ltd-walnut', target: 'fronts' });
    const [sid] = f.run('schedule.create', cabinetLegendDef());
    const t = computeSchedule(f.model, f.model.schedules[sid as string]!);
    const doors = t.rows.find((r) => r.cells['group'] === '2 dvířka a čela')!.cells;
    expect(doors['decor']).toBe('ořech');
  });
});
