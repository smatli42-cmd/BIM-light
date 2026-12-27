// Připomínky uživatele ke spotřebičům 2026-12-14 (STAV-nabytek-spotrebice, akceptační list P1–P3):
// duplikovat typ a přiřadit kusu, vložit spotřebič klikem do skříňky, digestoř samostatně.
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { slotOf } from '../item/mount-types.ts';

const N = 'STAV-nabytek-spotrebice P';

/** Vysoká skříň 600 × 2100 se soklem 100: nahoře 590, pod ní 590, dole zbytek (~750, na troubu vysoký). */
function tallCabinet(f: Fixture): string {
  const [c] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 2100,
    depth: 600,
    plinth: 100,
  });
  f.run('cabinet.splitSpace', { cabinetId: c, path: [], dir: 'rows', count: 3 });
  f.run('cabinet.setSpaceSize', { cabinetId: c, path: [0], size: 590 });
  f.run('cabinet.setSpaceSize', { cabinetId: c, path: [1], size: 590 });
  return c!;
}

const at = { x: 300, y: 300 };

describe(`${N}: připomínky uživatele 2026-12-14`, () => {
  it(`${N}1: Duplikovat typ – kopie s dalším označením a údaji spotřebiče hned patří kusu`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'oven', storeyId: f.storeyId, point: at });
    const old = f.model.items[id!]!.typeId;
    const [copy] = f.run('itemType.duplicate', { typeId: old, itemIds: [id] });
    const t = f.model.itemTypes[copy!]!;
    expect(t.mark).toBe('T2');
    expect(t.appliance).toEqual(f.model.itemTypes[old]!.appliance);
    expect(f.model.items[id!]!.typeId).toBe(copy);
    expect(f.editor.execute('itemType.duplicate', { typeId: old, itemIds: ['nic'] }).ok).toBe(false);
  });

  it(`${N}2: klik do skříňky – nejnižší volná přihrádka, do které se vejde; pak další volná`, () => {
    const f = fixture();
    const c = tallCabinet(f);
    const place = () =>
      f.editor.execute('item.place', {
        template: 'oven',
        storeyId: f.storeyId,
        point: at,
        mount: { kind: 'slot', cabinetId: c },
      });
    const a = place();
    expect(a.ok && slotOf(f.model.items[a.created[0]!]!)?.path).toEqual([1]);
    expect(a.ok && a.notes).toBeUndefined();
    const b = place();
    expect(b.ok && slotOf(f.model.items[b.created[0]!]!)?.path).toEqual([0]);
  });

  it(`${N}2: žádná přihrádka nesedí – nejbližší volná a hláška niky; žádná volná – stojí volně s hláškou`, () => {
    const f = fixture();
    const c = tallCabinet(f);
    const place = () =>
      f.editor.execute('item.place', {
        template: 'oven',
        storeyId: f.storeyId,
        point: at,
        mount: { kind: 'slot', cabinetId: c },
      });
    place();
    place();
    const third = place();
    expect(third.ok && slotOf(f.model.items[third.created[0]!]!)?.path).toEqual([2]);
    expect(third.ok && third.notes?.[0]).toMatch(/^Přihrádka 3: trouba vestavná potřebuje niku v 585–595 mm/);
    const fourth = place();
    const free = fourth.ok ? f.model.items[fourth.created[0]!]! : null;
    expect(free?.mount).toBeUndefined();
    expect(free?.point).toEqual(at);
    expect(fourth.ok && fourth.notes).toEqual([
      'Skříň A01 nemá volnou přihrádku – spotřebič T1 stojí volně.',
    ]);
  });

  it(`${N}3: digestoř – nad pracovní deskou spodek 650 mm nad ní, jinde 1 500 mm nad podlahou`, () => {
    const f = fixture();
    const cabs = [0, 600].map(
      (x) =>
        f.run('cabinet.create', {
          storeyId: f.storeyId,
          point: { x, y: 0 },
          width: 600,
          height: 870,
          depth: 600,
          plinth: 100,
        })[0]!,
    );
    const [wt] = f.run('worktop.create', { cabinetIds: cabs });
    const top = worktopGeometry(f.model, f.model.worktops[wt!]!)!.z1;
    const [over] = f.run('item.place', { template: 'hood', storeyId: f.storeyId, point: { x: 900, y: 600 } });
    expect(f.model.items[over!]!.elevation).toBeCloseTo(top + 650, 3);
    const [away] = f.run('item.place', {
      template: 'hood',
      storeyId: f.storeyId,
      point: { x: 3000, y: 3000 },
    });
    expect(f.model.items[away!]!.elevation).toBe(1500);
    const [given] = f.run('item.place', {
      template: 'hood',
      storeyId: f.storeyId,
      point: { x: 900, y: 600 },
      elevation: 1700,
    });
    expect(f.model.items[given!]!.elevation).toBe(1700);
  });
  it(`${N}2 (kontrola kroku): přesun do plné skříně – spotřebič se odpojí od původní přihrádky`, () => {
    const f = fixture();
    const a = tallCabinet(f);
    const [b] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 2000, y: 0 },
      width: 600,
      height: 870,
      depth: 600,
    });
    const [t1] = f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: a, path: [1] } });
    // Bez přestavby: trouba zabere jedinou přihrádku.
    f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: b, rebuild: false } });
    const r = f.editor.execute('item.update', { itemId: t1, mount: { kind: 'slot', cabinetId: b } });
    expect(r.ok ? r.notes : r.error.message).toEqual([
      'Skříň A02 nemá volnou přihrádku – spotřebič T1 stojí volně.',
    ]);
    expect(f.model.items[t1!]!.mount).toBeUndefined();
  });
});
