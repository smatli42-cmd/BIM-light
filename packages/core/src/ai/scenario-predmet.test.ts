// AI scénář – jednotný předmět, etapa J1 (docs/navrh-jednotny-predmet.md, akceptační list docs/STAV-predmet.md):
// jen JSON voláními postaví kuchyňskou linku s pracovní deskou a stůl, položí mikrovlnku na desku a tiskárnu
// na stůl s uložením na ploše, dotazem item.list zjistí uložení, posune stůl (tiskárna jde s ním), posune
// mikrovlnku po desce, posune skříňku pod ní (mikrovlnka jde s ní), mimo desku dostane chybu a nakonec ji uvolní.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-jednotny-predmet J1';

interface ItemRow {
  id: string;
  point: { x: number; y: number };
  mount: { kind: string; host?: { worktop?: string; board?: string[] }; u?: number; v?: number };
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
});
