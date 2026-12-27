// AI scénář – výklop, LED a nohy (maketa-menu-nabytku, etapa 7): „horní skříňku udělej s výklopem a LED pod polici, lavici
// a linku postav na kuželové nohy, stolu dej šikmé kuželové nohy“; stejné příkazy jako levý panel.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const M = 'maketa-menu-nabytku E7';
type Row = { name: string; count: number };
type Fitting = { id: string; kind: string; edge?: string; side?: string; length?: number; typeId?: string };

function scene() {
  const c = start();
  room(c);
  const one = (name: string, p: object) => must(c.ai.call<string[]>(name, { storeyId: c.storeyId, ...p })[0]);
  const rows = (cabinetId: string) =>
    must(c.ai.call<{ fittings: Row[] }[]>('cabinet.parts', { cabinetId })[0]).fittings;
  const fittings = (cabinetId: string) =>
    must(c.ai.call<{ cabinets: { fittings: Fitting[] }[] }>('cabinet.fittings', { cabinetId }).cabinets[0])
      .fittings;
  return { ...c, one, rows, fittings };
}

describe(`AI scénář: ${M}`, () => {
  it(`${M} 1, 2: horní skříňka s výklopem a LED pod policí, pak širší`, () => {
    const c = scene();
    const id = c.one('cabinet.create', {
      ...{ point: { x: 1000, y: 3650 }, width: 800, height: 400, depth: 350, plinth: 0, elevation: 1400 },
    });
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'top', shelves: 1 });
    expect(c.rows(id).map((r) => r.name)).toContain('Výklopné kování s tlumením (sada na čelo)');
    const spaces = JSON.stringify(c.ai.call('cabinet.spaces', { cabinetId: id }));
    expect(spaces).toContain('"hinge":"top"');
    const boards =
      c.ai.call<{ id: string; boards: { id: string; gen?: string; role: string }[] }[]>('cabinet.list');
    const shelf = must(
      must(boards.find((x) => x.id === id)).boards.find((b) => b.role.startsWith('shelf')),
    ).id;
    c.ai.call('cabinet.addFitting', { cabinetId: id, kind: 'led', host: shelf });
    const led = () => must(c.fittings(id).find((f) => f.kind === 'led'));
    const was = must(led().length);
    expect(led()).toMatchObject({ edge: 'front', side: 'bottom', offset: 25 });
    c.ai.call('cabinet.setCorpus', { cabinetId: id, width: 1000 });
    expect(led().length).toBe(was + 200);
    expect(c.rows(id).some((r) => r.name.includes(`délka ${was + 200} mm`))).toBe(true);
    expect(c.ai.call('cabinet.check', {})).toEqual([]);
  });

  it(`${M} 3: lavice na nohách z AI, linka na stejné nohy jedním příkazem`, () => {
    const c = scene();
    const legs = c.ai.call<{ id: string }[]>('cabinet.partTemplates', { mount: 'leg' }).map((x) => x.id);
    expect(legs).toContain('turned-leg');
    const part = { template: 'turned-leg' };
    const bench = c.one('cabinet.createFromTemplate', { template: 'bench', point: { x: 1000, y: 500 } });
    c.ai.call('cabinet.setUnderside', { cabinetId: bench, kind: 'foot', height: 150, part });
    expect(must(c.rows(bench).find((r) => r.name.includes('Kuželová noha'))).count).toBe(4);
    const pair = [3000, 3600].map((x) =>
      c.one('cabinet.create', { point: { x, y: 500 }, width: 600, height: 800, depth: 400 }),
    );
    const [row] = c.ai.call<string[]>('assembly.create', { memberIds: pair });
    c.ai.call('assembly.setUnderside', {
      id: row,
      kind: 'base',
      height: 120,
      part: { template: 'sled-base' },
    });
    for (const id of pair) expect(c.fittings(id)).toMatchObject([{ kind: 'base', height: 120 }]);
    expect(c.ai.call('cabinet.check', {})).toEqual([]);
  });

  it('průchod nábytkem 2026-12-27: LED jen do prostřední přihrádky, pak po celé desce; kontejner ke stolu', () => {
    const c = scene();
    const id = c.one('cabinet.create', {
      point: { x: 1000, y: 1000 },
      width: 1800,
      height: 2200,
      depth: 600,
    });
    c.ai.call('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 3 });
    type Listed = { id: string; boards: { id: string; gen?: string }[] };
    const listed = must(c.ai.call<Listed[]>('cabinet.list').find((x) => x.id === id));
    const top = must(listed.boards.find((b) => b.gen === 'top')).id;
    c.ai.call('cabinet.addFitting', { cabinetId: id, kind: 'led', host: top, x: 900 });
    expect(c.fittings(id)).toMatchObject([{ kind: 'led', x: 900 }]);
    // Pásek jen v přihrádce příčky neprotne, přes celou desku ano – kontrola to řekne.
    expect(c.ai.call('cabinet.check', {})).toEqual([]);
    c.ai.call('cabinet.updateFitting', { cabinetId: id, fittingId: must(c.fittings(id)[0]).id, x: null });
    expect((c.fittings(id)[0] as { x?: number }).x).toBeUndefined();
    const box = c.one('cabinet.createFromTemplate', { template: 'pedestal', point: { x: 4000, y: 1000 } });
    expect(c.fittings(box).some((f) => (f as { kind: string }).kind === 'caster')).toBe(true);
    const found = c.ai.call<{ cabinetId?: string }[]>('cabinet.check', {});
    expect(found.filter((x) => JSON.stringify(x).includes(box))).toEqual([]);
  });

  it(`${M} 4: stůl se šikmými kuželovými nohami drží i po změně rozměru, pak nohy z AI`, () => {
    const c = scene();
    const id = c.one('cabinet.createTable', {
      point: { x: 1000, y: 1000 },
      width: 1600,
      depth: 800,
      height: 750,
      base: 'legs',
    });
    type Leg = { partId: string; tilt: number; tip: number | null; type: string | null };
    const base = () =>
      must(c.ai.call<{ tables: { base: Leg[] }[] }>('cabinet.table', { cabinetId: id }).tables[0]).base;
    const leg = (p: object) =>
      c.ai.call('cabinet.setTableLeg', { cabinetId: id, partId: must(base()[0]).partId, all: true, ...p });
    leg({ tilt: 8, tip: 25 });
    c.ai.call('cabinet.setTable', { cabinetId: id, width: 2000 });
    expect(base().map((b) => [b.tilt, b.tip])).toEqual(Array(4).fill([8, 25]));
    leg({ part: { template: 'hairpin-leg' } });
    expect(base().map((b) => b.type)).toEqual(Array(4).fill(must(base()[0]).type));
    expect(must(base()[0]).type).toMatch(/Vlásenková/);
    expect(c.ai.call('cabinet.check', {})).toEqual([]);
  });
});
