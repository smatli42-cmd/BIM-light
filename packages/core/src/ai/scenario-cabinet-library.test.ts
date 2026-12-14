// AI scénář – vlastní knihovna skříní (docs/STAV-nabytek-knihovna.md): jen JSON voláními postaví skříňku
// s troubou, zabalí ji do položky knihovny (cabinetLibrary.pack; zápis do knihovny dělá aplikace), zapíše
// skříni odkaz, souhrn knihovny přečte cabinetLibrary.list, vloží druhou kopii ke stěně a po nové verzi
// položky ji aktualizuje – poloha a označení zůstanou, trouba je v přihrádce nové verze.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'STAV-nabytek-knihovna';

interface Cab {
  id: string;
  mark: string;
  position: { x: number; y: number };
  width: number;
}

describe(`AI scénář: ${P} / knihovna skříní`, () => {
  it(`${P} SK 1–7 / uložit skříň s troubou, vložit z knihovny ke stěně, aktualizovat z nové verze`, () => {
    const c = start();
    const [left] = room(c);
    const [k1] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 700 },
      width: 600,
      height: 870,
      depth: 600,
      plinth: 100,
    });
    c.ai.call('cabinet.splitSpace', { cabinetId: k1, path: [], dir: 'rows' });
    c.ai.call('cabinet.setSpaceSize', { cabinetId: k1, path: [0], size: 590 });
    c.ai.call('item.place', { template: 'oven', host: { cabinetId: k1, path: [0] } });

    const entry = (version: number) => ({
      format: 'bim-light-skrin',
      id: 'SKR-1',
      name: 'Spodní 60 trouba',
      set: 'Kuchyň – spodní',
      version,
      savedAt: '',
      package: c.ai.call<unknown>('cabinetLibrary.pack', { cabinetId: k1 }),
    });
    const v1 = entry(1);
    c.ai.call('cabinetLibrary.save', { cabinetId: k1, itemId: 'SKR-1', name: v1.name, version: 1 });
    const lib = c.ai.call<{ sets: { set: string; entries: { appliances: string[] }[] }[] }>(
      'cabinetLibrary.list',
      { library: [v1] },
    );
    expect(lib.sets.map((s) => [s.set, s.entries[0]?.appliances])).toEqual([
      ['Kuchyň – spodní', ['Trouba vestavná']],
    ]);

    const [k2] = c.ai.call<string[]>('cabinetLibrary.place', {
      entry: v1,
      wallId: left,
      point: { x: 200, y: 1600 },
    });
    const before = must(c.ai.call<Cab[]>('cabinet.list', {}).find((x) => x.id === k2));

    c.ai.call('cabinet.setCorpus', { cabinetId: k1, width: 700 });
    c.ai.call('cabinetLibrary.update', { cabinetId: k2, entry: entry(2) });
    const after = must(c.ai.call<Cab[]>('cabinet.list', {}).find((x) => x.id === k2));
    expect(after.mark).toBe(before.mark);
    expect(after.position).toEqual(before.position);
    const ovens = c.ai.call<{ host: { cabinetId: string } | null }[]>('appliance.list', {
      storeyId: c.storeyId,
    });
    expect(ovens.filter((o) => o.host?.cabinetId === k2)).toHaveLength(1);
  });
});
