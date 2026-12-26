// AI scénář – samostatný čalouněný panel (docs/STAV-nabytek-atyp.md, „Čalouněný panel“ 8): „udělej čtvercový polštář
// 400 × 400 a dej ho dvakrát na bok skříně a jako sedák mezi skříně“.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'STAV-nabytek-atyp / panel 8';

interface CabinetRow {
  id: string;
  boards: { id: string; name: string }[];
}
interface ItemRow {
  id: string;
  params: Record<string, number>;
  mount: { kind: string; side?: string };
}

describe(`AI scénář: ${P} – polštář na bok a sedák mezi skříně`, () => {
  it(`${P}: dva polštáře na bok, sedák do mezery, výpis, kontrola, chyba s radou, Zpět`, () => {
    const c = start();
    const make = (x: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          ...{ storeyId: c.storeyId, point: { x, y: 0 }, width: 600, height: 900, depth: 450, plinth: 0 },
        })[0],
      );
    const [a, b] = [make(0), make(1300)];
    const row = must(c.ai.call<CabinetRow[]>('cabinet.list', { cabinetId: a })[0]);
    const side = must(row.boards.find((x) => x.name === 'bok levý'));
    const list = c.ai.call<{ id: string; name: string }[]>('item.templates');
    expect(list.find((t) => t.id === 'cushionPanel')?.name).toBe('Čalouněný panel');

    const two = c.ai.call<string[]>('item.place', {
      ...{ template: 'cushionPanel', params: { width: 400, height: 400 } },
      mount: { kind: 'face', host: { board: [a, side.id] } },
      array: { rows: 2 },
    });
    expect(two).toHaveLength(1);
    const [seat] = c.ai.call<string[]>('item.place', {
      ...{ template: 'cushionPanel', params: { height: 400 } },
      mount: { kind: 'between', cabinets: [a, b], level: 450 },
    });
    const items = () => c.ai.call<{ items: ItemRow[] }>('item.list', {}).items;
    expect(items()).toHaveLength(2);
    expect(must(items().find((x) => x.id === two[0])).params).toMatchObject({ rows: 2, width: 400 });
    expect(must(items().find((x) => x.id === seat)).params).toMatchObject({ width: 696, height: 400 });
    expect(must(items().find((x) => x.id === two[0])).mount).toMatchObject({ kind: 'face', side: 'left' });

    // Opěrák na stěnu za kusem patří tomu kusu: dotaz ho ukáže, kopie i smazání kusu ho vezmou s sebou.
    const [behind] = c.ai.call<string[]>('item.place', {
      ...{ template: 'cushionPanel', params: { width: 500, height: 400 } },
      mount: { kind: 'face', host: { behind: b }, u: 300, v: 1300 },
    });
    expect(must(items().find((x) => x.id === behind)).mount).toMatchObject({ host: { behind: b } });
    c.ai.call('item.delete', { itemIds: [must(behind)] });

    const out = c.ai.call<{ panels: { count: number; length: number }[]; supports: { count: number }[] }>(
      'item.upholstery',
      {},
    );
    expect(out.panels.map((p) => [p.count, p.length])).toEqual([
      [2, 400],
      [1, 696],
    ]);
    expect(out.supports).toMatchObject([{ count: 2 }]);
    expect(c.ai.call('cabinet.check', {})).toEqual([]);

    // Panel z jednoho kusu: vyplnit bok, druhý bok zrcadlově nejde z osy – chyba řekne proč.
    c.ai.call('item.fillFace', { itemId: must(two[0]) });
    expect(must(items().find((x) => x.id === two[0])).params).toMatchObject({ cols: 1, rows: 2 });
    const twin = c.ai.raw('item.mirrorOnFace', { itemId: must(two[0]) });
    expect(JSON.stringify(twin)).toMatch(/na ose plochy/);

    // Jiný potah jen jednoho kusu (menu nábytku E2): druhý panel zůstane, jak je.
    const fabrics = c.ai.call<{ id: string; name: string }[]>('material.list', {});
    const other = must(fabrics.at(-1));
    c.ai.call('item.update', { itemId: must(two[0]), materials: { fabric: other.id } });
    const typeOf = (id: string) => (items().find((x) => x.id === id) as unknown as { typeId: string }).typeId;
    expect(typeOf(must(two[0]))).not.toBe(typeOf(must(seat)));

    const bad = c.ai.raw('item.update', {
      itemId: must(two[0]),
      mount: { kind: 'face', host: { board: [a, side.id] }, side: 'top' },
    });
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toMatch(/stranu top nemá – zadej left nebo right/);
  });
});
