// Scénář AI pro základy (docs/navrh-zaklady.md, etapa Z1, příklad 9): z věty „založ dům na pasech 600, spára −1,3“
// jeden příkaz se stejným výsledkem jako okno Založit pod stěnami; pak dotazy a úprava jednoho pasu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { aiClient } from '../testing/ai-client.ts';

const N = 'navrh-zaklady Z1/9';

interface Listed {
  footings: { id: string; wallPlace: string; bottom: number; concrete: number; locks: string[] }[];
  total: { concrete: number; formwork: number };
  free: { wallId: string; place: string }[];
}

function house() {
  const ai = aiClient();
  const storeyId = Object.keys(ai.model().storeys)[0]!;
  const type = (name: string) => Object.values(ai.model().wallTypes).find((t) => t.name === name)!.id;
  ai.call('wall.rectangle', {
    storeyId,
    typeId: type('Obvodová zateplená 465'),
    a: vec(0, 0),
    b: vec(10800, 7900),
  });
  ai.call('wall.create', {
    storeyId,
    typeId: type('Nosná zeď 330'),
    path: { kind: 'line', start: vec(0, 4300), end: vec(10800, 4300) },
    autoConnect: true,
  });
  return ai;
}

describe(`${N}: založení domu jednou větou`, () => {
  it(`${N}: command.find najde příkaz podle české věty`, () => {
    const ai = house();
    const names = ai.tools.map((t) => t.name);
    expect(names).toContain('foundation.createUnderWalls');
    expect(names).toContain('foundation.excavation');
  });

  it(`${N}: jeden příkaz = pět pasů, deska a půdorys základů; dotaz vrátí objem i výšky`, () => {
    const ai = house();
    const before = ai.call<Listed>('foundation.list');
    expect(before.free).toHaveLength(5);
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const list = ai.call<Listed>('foundation.list');
    expect(list.total).toEqual({ concrete: 14.78, formwork: 24.78 });
    expect(list.footings.every((f) => f.bottom === -1300)).toBe(true);
    expect(list.free).toEqual([]);
    expect(Object.values(ai.model().views).some((v) => v.kind === 'foundation')).toBe(true);
  });

  it(`${N}: „severní pas dej o 25 cm hlouběji a zase vrať“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', {});
    const north = () => ai.call<Listed>('foundation.list').footings.find((f) => f.wallPlace === 'severní')!;
    ai.call('footing.update', { footingIds: [north().id], bottom: -1550 });
    expect(north()).toMatchObject({ bottom: -1550, locks: ['bottom'] });
    const levels = ai.call<{ kind: string; level: number }[]>('foundation.excavation');
    expect(levels.filter((e) => e.kind === 'trench').map((e) => e.level)).toEqual(
      expect.arrayContaining([-1300, -1550]),
    );
    ai.call('footing.resetManual', { footingIds: [north().id] });
    expect(north()).toMatchObject({ bottom: -1300, locks: [] });
  });

  it(`${N}: typ jde zkopírovat, upravit a smazat jen s náhradou`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', {});
    const type = Object.keys(ai.model().footingTypes)[0]!;
    const [copy = ''] = ai.call<string[]>('footingType.duplicate', { typeId: type });
    ai.call('footingType.update', { typeId: copy, name: 'Pas do výkopu', pour: 'pit' });
    const id = ai.call<Listed>('foundation.list').footings[0]!.id;
    ai.call('footing.setType', { footingIds: [id], typeId: copy });
    expect(ai.raw('footingType.delete', { typeId: copy }).error?.message).toMatch(/zvol náhradu/);
    ai.call('footingType.delete', { typeId: copy, replacementId: type });
    expect(Object.keys(ai.model().footingTypes)).toEqual([type]);
    // Rozdělený způsob betonáže už není: jedna rýha s pracovním prostorem.
    const trench = ai.call<{ kind: string; workspace: number }[]>('foundation.excavation');
    expect(trench.filter((e) => e.kind === 'trench')).toMatchObject([{ workspace: 600 }]);
  });

  it(`${N}: „zkontroluj základy, oprav je a dej mi výkaz betonu“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const middle = ai.call<Listed>('foundation.list').footings.find((f) => f.wallPlace === 'střední')!;
    ai.call('footing.delete', { footingIds: [middle.id] });
    const issues = () =>
      ai
        .call<{ kind: string; fix?: { command: string; params: object } }[]>('model.check')
        .filter((i) => i.kind.startsWith('footing'));
    const [missing] = issues();
    expect(missing).toMatchObject({ kind: 'footingMissing', fix: { command: 'footing.create' } });
    ai.call(missing!.fix!.command, { ...missing!.fix!.params });
    expect(issues()).toEqual([]);
    // Přísnější mez od statika: pasy jsou mělké všechny, program jen upozorní.
    ai.call('project.setFoundationRules', { depthOuter: 1200, depthInner: 1200 });
    expect(issues().map((i) => i.kind)).toEqual(Array(5).fill('footingShallow'));
    // Betonáž do výkopu: přirážka 3,5 % zvlášť, objem zůstane.
    const typeId = Object.keys(ai.model().footingTypes)[0]!;
    ai.call('footingType.update', { typeId, pour: 'pit' });
    const [scheduleId] = ai.call<string[]>('schedule.create', { source: 'footings', name: 'Výkaz základů' });
    const table = ai.call<{ rows: { kind: string; cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId,
    });
    expect(table.rows.at(-1)).toMatchObject({
      kind: 'total',
      cells: { concrete: 29.4, formwork: 24.78, pitExtra: 0.52 },
    });
  });
});
