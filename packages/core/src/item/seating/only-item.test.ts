// Osazení jen jednoho kusu (uživatel 2026-12-22): item.update › seating založí nebo najde druhý typ, ostatní kusy
// zůstanou; a předměty na skříni pro řádek „V desce“ v info boxu.
import { describe, expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';
import { MAIN_MODEL } from '../../model/types.ts';
import { itemUpdate } from '../../commands/item/update.ts';
import { itemShape } from '../frame.ts';
import { itemsHostedBy } from './on-host.ts';

const N = 'základ 19 osazení 15';

function two() {
  const f = fixture();
  const BASE = { width: 900, height: 760, depth: 600, plinth: 100, top: 'rails' };
  const cabs = [0, 900].map(
    (x) => f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...BASE })[0]!,
  );
  const [worktop] = f.run('worktop.create', { cabinetIds: cabs });
  const put = (x: number) =>
    f.run('item.place', { template: 'washbasinTop', storeyId: f.storeyId, point: { x, y: 490 } })[0]!;
  const ids = [put(450), put(1350)] as const;
  const type = (id: string) => f.model.itemTypes[f.model.items[id]!.typeId]!;
  const cut = (id: string) => f.model.worktops[worktop!]!.cutouts?.find((c) => c.source === id)?.width;
  return { f, cabs, worktop: worktop!, ids, type, cut };
}

describe(`${N}: osazení jen tohoto kusu`, () => {
  it(`${N}: kus dostane druhý typ a nový otvor, druhý kus zůstane, jedno Zpět vrátí obojí`, () => {
    const { f, ids, type, cut } = two();
    const [a, b] = ids;
    const old = type(a);
    f.run('item.update', { itemId: a, seating: { kind: 'recessed', above: 0 } });
    expect(type(a)).toMatchObject({
      name: 'Umyvadlová mísa – zapuštěné',
      seating: { kind: 'recessed', above: 0 },
    });
    expect(type(a).mark).not.toBe(old.mark);
    expect(cut(a)).toBeCloseTo(500, 0);
    expect(type(b)).toEqual(old);
    expect(cut(b)).toBe(45);
    f.editor.undo();
    expect(type(a)).toEqual(old);
    expect(cut(a)).toBe(45);
    expect(Object.keys(f.model.itemTypes)).toHaveLength(1);
  });

  it(`${N}: totéž osazení u druhého kusu najde hotový typ, stejné osazení nezaloží nic`, () => {
    const { f, ids, type } = two();
    for (const itemId of ids) f.run('item.update', { itemId, seating: { kind: 'under' } });
    expect(type(ids[0]).id).toBe(type(ids[1]).id);
    f.run('item.update', { itemId: ids[0], seating: { kind: 'under' } });
    expect(Object.keys(f.model.itemTypes)).toHaveLength(2);
  });

  it(`${N}: typ i osazení v jednom příkazu – platí osazení, i když je jeho typ ten dnešní`, () => {
    const { f, ids, type } = two();
    const [a, b] = ids;
    const top = type(a).id;
    f.run('item.update', { itemId: b, seating: { kind: 'under' } });
    f.run('item.update', { itemId: a, typeId: type(b).id, seating: { kind: 'top' } });
    expect(type(a).id).toBe(top);
    f.run('item.update', { itemId: a, typeId: type(b).id });
    expect(type(a).id).toBe(type(b).id);
  });

  it(`${N}: chyba kusu po změně šablony změnou osazení nezmizí`, () => {
    const { f, ids } = two();
    const it0 = f.model.items[ids[0]]!;
    const stale = { message: 'šablona', shape: itemShape(f.model, it0)! };
    const model = { ...f.model, items: { ...f.model.items, [it0.id]: { ...it0, stale } } };
    const params = { itemId: it0.id, seating: { kind: 'under' as const } };
    const out = itemUpdate.run(model, params, { newId: () => 'novy', variant: MAIN_MODEL });
    expect(out.model.items[it0.id]).toMatchObject({ stale: { message: 'šablona' }, typeId: 'novy' });
  });

  it(`${N}: míry kusu zůstanou, nepovolené osazení a otvor přes hranu jsou chyba`, () => {
    const { f, ids } = two();
    const [a] = ids;
    f.run('item.update', { itemId: a, params: { width: 600 }, seating: { kind: 'recessed' } });
    expect(f.model.items[a]!.params.width).toBe(600);
    const chair = f.run('item.place', {
      template: 'chair',
      storeyId: f.storeyId,
      point: { x: 3000, y: 0 },
    })[0]!;
    const bad = f.editor.execute('item.update', { itemId: chair, seating: { kind: 'under' } });
    expect(bad.ok ? '' : bad.error.message).toMatch(/osazení nemá/);
    // Mísa na desce přesahuje hranu, otvor odpadu ještě ne; zapustit ji tam nejde.
    f.run('item.update', { itemId: ids[1], point: { x: 1350, y: 270 } });
    const over = f.editor.execute('item.update', { itemId: ids[1], seating: { kind: 'recessed', above: 0 } });
    expect(over.ok ? '' : over.error.message).toMatch(/přes hranu/);
    expect(f.model.items[ids[1]]!.mount).toBeDefined();
  });
});

describe('základ 19 osazení 16: předměty na skříni', () => {
  it('základ 19 osazení 16: skříň vrátí svůj předmět, deska oba, název bez osazení', () => {
    const { f, cabs, worktop, ids } = two();
    f.run('item.update', { itemId: ids[0], seating: { kind: 'recessed' } });
    const first = { id: ids[0], name: 'Umyvadlová mísa', seating: 'recessed' };
    expect(itemsHostedBy(f.model, [cabs[0]!])).toEqual([first]);
    expect(itemsHostedBy(f.model, [worktop])).toEqual([first, { ...first, id: ids[1], seating: 'top' }]);
    expect(itemsHostedBy(f.model, ['jiné'])).toEqual([]);
  });
});
