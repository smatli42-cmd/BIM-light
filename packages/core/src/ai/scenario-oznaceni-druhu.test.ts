// AI scénář – označení po druzích (docs/STAV-interier.md, akceptační list 7): jen JSON voláními postaví stejné
// skříně, pozná skupinu z furniture.list › sameIds, přepíše její označení, jednu skříň upraví a zase vrátí.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'STAV-interier Označení po druzích';

interface Piece {
  id: string;
  mark: string;
  sameIds?: string[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} 7: skupina stejných skříní z dotazu, přepis celé skupiny, úprava jedné, schránka a výpis`, () => {
    const c = start();
    const box = { width: 900, height: 2200, depth: 600, doors: 2 };
    const cab = (x: number) =>
      must(c.ai.call<string[]>('cabinet.create', { storeyId: c.storeyId, point: { x, y: 0 }, ...box })[0]);
    const ids = [cab(0), cab(1000), cab(2000)];
    c.ai.call('item.place', { template: 'chair', storeyId: c.storeyId, point: { x: 500, y: 2000 } });
    const list = () => c.ai.call<Piece[]>('furniture.list', { storeyId: c.storeyId });
    const marks = () => list().map((p) => p.mark);
    expect(marks()).toEqual(['A01', 'A01', 'A01', 'N01']);
    expect(must(list().find((p) => p.id === ids[1])).sameIds).toEqual(ids);
    expect(must(list().at(-1)).sameIds).toBeUndefined();

    c.ai.call('furniture.setMark', { elementId: ids[2], mark: 'S10' });
    expect(marks()).toEqual(['S10', 'S10', 'S10', 'N01']);
    c.ai.call('cabinet.setCorpus', { cabinetId: ids[0], width: 700 });
    expect(marks()).toEqual(['A01', 'S10', 'S10', 'N01']);
    expect(must(list()[0]).sameIds).toEqual([ids[0]]);
    c.ai.call('cabinet.setCorpus', { cabinetId: ids[0], width: 900 });

    const pack = c.ai.call('clipboard.pack', { cabinetIds: ids.slice(0, 1) });
    c.ai.call('clipboard.paste', { package: pack, storeyId: c.storeyId, vector: { x: 0, y: 5000 } });
    expect(marks()).toEqual(['S10', 'S10', 'S10', 'S10', 'N01']);

    const [sch] = c.ai.call<string[]>('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const t = c.ai.call<{ rows: { kind: string; cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId: sch,
    });
    const rows = t.rows.filter((r) => r.kind === 'item').map((r) => [r.cells['mark'], r.cells['count']]);
    expect(rows).toEqual([
      ['N01', 1],
      ['S10', 4],
    ]);
  });
});

describe('AI scénář: STAV-interier Čísla za sebou / Popsat a Přečíslovat', () => {
  it('STAV-interier Čísla za sebou 7: AI popíše nábytek za sebou a přečísluje ho stejnými příkazy', () => {
    const c = start();
    const cab = (x: number, width: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          ...{ storeyId: c.storeyId, point: { x, y: 3000 } },
          ...{ width, height: 2200, depth: 600, doors: 2 },
        })[0],
      );
    const marks = (ids: string[]) => {
      const list = c.ai.call<Piece[]>('furniture.list', { storeyId: c.storeyId });
      return ids.map((id) => must(list.find((p) => p.id === id)).mark);
    };
    const [third, first] = [cab(3000, 900), cab(0, 700)];
    expect(marks([first, third])).toEqual(['A02', 'A01']);
    c.ai.call('furnitureLabel.addAll', { storeyId: c.storeyId });
    expect(marks([first, third])).toEqual(['A01', 'A02']);
    // Nová skříň mezi nimi: popsané čísla drží, celé pořadí srovná až Přečíslovat.
    const second = cab(1500, 800);
    c.ai.call('furnitureLabel.addAll', { storeyId: c.storeyId });
    expect(marks([first, second, third])).toEqual(['A01', 'A03', 'A02']);
    c.ai.call('furniture.renumberMarks', {});
    expect(marks([first, second, third])).toEqual(['A01', 'A02', 'A03']);
  });
});
