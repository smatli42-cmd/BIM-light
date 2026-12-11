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
  f.run('cabinet.setSpace', { cabinetId: id as string, path: [], handle: { kind: 'bar', length: 160 } });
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
      '4 police',
      '6 kování',
    ]);
    const doors = items.find((r) => r['group'] === '2 dvířka a čela')!;
    expect(doors['count']).toBe(2);
    expect(doors['legend']).toContain('LTD');
    const fit = items.find((r) => r['group'] === '6 kování')!;
    expect([fit['legend'], fit['count']]).toEqual(['Madlo rozteč 160 mm', 2]);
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
