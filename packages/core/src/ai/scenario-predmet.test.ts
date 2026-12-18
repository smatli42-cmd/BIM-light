// AI scénář – jednotný předmět, etapa J1 (docs/navrh-jednotny-predmet.md, akceptační list docs/STAV-predmet.md):
// jen JSON voláními postaví kuchyňskou linku s pracovní deskou a stůl, položí mikrovlnku na desku a tiskárnu
// na stůl s uložením na ploše, dotazem item.list zjistí uložení, posune stůl (tiskárna jde s ním), posune
// mikrovlnku po desce, posune skříňku pod ní (mikrovlnka jde s ní), mimo desku dostane chybu a nakonec ji uvolní.
// Etapa J2: dřez a varná deska bez mount leží na desce, výřez z modelu jde se skříňkou pod nimi (item.list cutouts, od J3 všechny výřezy kusu).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-jednotny-predmet J1';

interface ItemRow {
  id: string;
  point: { x: number; y: number };
  mount: { kind: string; host?: { worktop?: string; board?: string[] }; u?: number; v?: number };
  cutouts?: { host: { worktop?: string }; id: string; x: number; y: number; width: number }[];
}
const items = (c: ReturnType<typeof start>) => c.ai.call<{ items: ItemRow[] }>('item.list', {}).items;
const row = (c: ReturnType<typeof start>, id: string) => must(items(c).find((r) => r.id === id));

describe(`AI scénář: ${P} / uložení předmětu`, () => {
  it(`${P} / mikrovlnka na pracovní desce, tiskárna na stole, posun hostitele, posun po ploše, uvolnění`, () => {
    const c = start();
    const [left] = room(c);
    const box = { width: 600, height: 870, depth: 600, plinth: 100 };
    const k = [700, 1300].map(
      (y) => c.ai.call<string[]>('cabinet.create', { wallId: left, point: { x: 200, y }, ...box })[0]!,
    );
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: k });
    const [table] = c.ai.call<string[]>('cabinet.createTable', {
      storeyId: c.storeyId,
      point: { x: 2000, y: 2000 },
      ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
    });

    const [mw] = c.ai.call<string[]>('item.place', {
      template: 'microwave',
      storeyId: c.storeyId,
      point: { x: 200, y: 1000 },
      rotation: 90,
      mount: { kind: 'face', host: { worktop: wt } },
    });
    expect(row(c, must(mw)).mount).toMatchObject({ kind: 'face', host: { worktop: wt } });
    const [pr] = c.ai.call<string[]>('item.place', {
      template: 'printer',
      storeyId: c.storeyId,
      point: { x: 2800, y: 2400 },
      mount: { kind: 'face' },
    });
    expect(must(row(c, must(pr)).mount.host?.board)[0]).toBe(table);

    const before = row(c, must(pr)).point;
    c.ai.call('selection.move', { cabinetIds: [table], vector: { x: 500, y: 0, z: 0 } });
    expect(row(c, must(pr)).point.x).toBeCloseTo(before.x + 500, 3);

    c.ai.call('item.update', { itemId: mw, point: { x: 200, y: 1500 } });
    expect(row(c, must(mw)).mount.kind).toBe('face');
    // Posun jen skříňky, na které mikrovlnka leží (připomínka 2026-12-18): mikrovlnka jde s ní.
    const at = row(c, must(mw)).point;
    c.ai.call('selection.move', { cabinetIds: [k[1]], vector: { x: 0, y: 150, z: 0 } });
    expect(row(c, must(mw)).point.y).toBeCloseTo(at.y + 150, 3);
    const out = c.ai.raw('item.update', { itemId: mw, point: { x: 3000, y: 1500 } });
    expect(out.ok).toBe(false);
    c.ai.call('item.update', { itemId: mw, mount: { kind: 'free' } });
    expect(row(c, must(mw)).mount).toEqual({ kind: 'free' });
  });

  it(`navrh-jednotny-predmet J2 / dřez a varná deska na desce: výřez jde se skříňkou pod nimi`, () => {
    const c = start();
    const [left] = room(c);
    const box = { width: 600, height: 870, depth: 600, plinth: 100 };
    const k = [700, 1300].map(
      (y) => c.ai.call<string[]>('cabinet.create', { wallId: left, point: { x: 200, y }, ...box })[0]!,
    );
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: k });
    // Zadní hrana 80 mm od stěny: výřez celý v desce hloubky 620 (Rozhodl Code J3 2 – přesah výřezu je chyba).
    const at = (y: number) => ({ storeyId: c.storeyId, point: { x: 80, y }, rotation: 90 });
    const [sink] = c.ai.call<string[]>('item.place', { template: 'sink', ...at(700) });
    const [hob] = c.ai.call<string[]>('item.place', { template: 'hob', ...at(1300) });
    const cut = (id: string) => must(row(c, id).cutouts?.[0]);
    expect(cut(must(sink))).toMatchObject({ host: { worktop: wt }, id: sink, width: 560 });
    const [s0, h0] = [cut(must(sink)).y, cut(must(hob)).y];

    c.ai.call('selection.move', { cabinetIds: [k[0]], vector: { x: 0, y: -100, z: 0 } });
    expect(cut(must(sink)).y).toBeCloseTo(s0 - 100, 3);
    expect(cut(must(hob)).y).toBeCloseTo(h0, 3);
    expect(c.ai.raw('item.update', { itemId: sink, point: { x: 3000, y: 700 } }).ok).toBe(false);
    c.ai.call('item.update', { itemId: hob, mount: { kind: 'free' } });
    expect(row(c, must(hob)).cutouts).toBeUndefined();
  });
});
