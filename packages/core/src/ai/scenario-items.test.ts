// AI scénář – volný nábytek P1 (docs/navrh-volny-nabytek.md, STAV-predmety 8): jen JSON voláními zjistí šablony
// a rozsahy (item.templates), zařídí obývák (pohovka 2200, stůl se 4 židlemi, postel 1600), upraví jeden kus
// (typ se nemění), dostane českou chybu u nesmyslného parametru a vše ověří dotazem item.list. P2: ložnice
// s nočními stolky a komodou, vlastní půdorysná značka typu (item.symbol, itemType.setSymbol / resetSymbol).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Template {
  id: string;
  params: { key: string; default: unknown; min?: number; max?: number }[];
}
interface Listing {
  types: { id: string; mark: string; template: string; params: Record<string, unknown> }[];
  items: { id: string; typeId: string; params: Record<string, unknown>; size: { width: number } }[];
}

const P = 'STAV-predmety P1 8';

describe(`AI scénář: ${P} / volný nábytek`, () => {
  it(`${P} / obývák: pohovka 2200, stůl se 4 židlemi, postel 1600`, () => {
    const c = start();
    room(c);
    const templates = c.ai.call<Template[]>('item.templates', {});
    expect(templates.map((t) => t.id)).toEqual(expect.arrayContaining(['chair', 'table', 'sofa', 'bed']));
    const sofaWidth = must(
      must(templates.find((t) => t.id === 'sofa')).params.find((p) => p.key === 'width'),
    );
    expect(sofaWidth.max).toBeGreaterThanOrEqual(2200);

    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: { x, y } });
    const [sofa] = c.ai.call<string[]>('item.place', {
      template: 'sofa',
      ...at(3000, 3850),
      params: { width: 2200 },
    });
    const [table] = c.ai.call<string[]>('item.place', {
      template: 'table',
      ...at(1500, 1500),
      params: { chairs: 4 },
    });
    const [bed] = c.ai.call<string[]>('item.place', {
      template: 'bed',
      ...at(5850, 2000),
      rotation: -90,
      params: { mattressWidth: 1600 },
    });

    let list = c.ai.call<Listing>('item.list', { storeyId: c.storeyId });
    expect(list.items).toHaveLength(3);
    expect(list.types.map((t) => t.mark).sort()).toEqual(['L1', 'P1', 'ST1']);
    expect(must(list.items.find((i) => i.id === sofa)).size.width).toBe(2200);
    expect(must(list.items.find((i) => i.id === bed)).size.width).toBe(1700);

    // Delší stůl jen u tohoto kusu – typ zůstává s výchozí délkou.
    c.ai.call('item.update', { itemId: table, params: { width: 2000, chairs: 6 } });
    list = c.ai.call<Listing>('item.list', { itemId: table });
    const t = must(list.types.find((x) => x.template === 'table'));
    expect(must(list.items[0]).params['chairs']).toBe(6);
    expect(t.params['width']).toBe(1600);

    // Nesmyslný parametr: česká chyba s rozsahem, model se nezmění.
    const bad = c.ai.raw('item.update', { itemId: sofa, params: { seats: 9 } });
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toMatch(/Počet sedáků 9 mimo rozsah 1 – 4 ks/);

    const summary = c.ai.call<{ counts: Record<string, number> }>('project.summary', {});
    expect(summary.counts['items']).toBe(3);
  });

  it(`STAV-predmety P2 6 / ložnice: noční stolky k posteli, komoda; vlastní značka postele`, () => {
    const c = start();
    room(c);
    const ids = c.ai.call<Template[]>('item.templates', {}).map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(['nightstand', 'dresser', 'cornerSofa', 'armchair']));
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: { x, y } });
    const [bed] = c.ai.call<string[]>('item.place', { template: 'bed', ...at(3000, 4000), rotation: 0 });
    // Postel 1700 široká: noční stolky 450 vedle ní, zády ke stejné stěně.
    for (const x of [3000 - 850 - 225 - 50, 3000 + 850 + 225 + 50])
      c.ai.call('item.place', { template: 'nightstand', ...at(x, 4000) });
    c.ai.call('item.place', { template: 'dresser', ...at(1000, 1000), rotation: 180, params: { rows: 3 } });
    const list = c.ai.call<Listing>('item.list', { storeyId: c.storeyId });
    expect(list.items).toHaveLength(4);
    expect(list.types.map((t) => t.mark).sort()).toEqual(['KO1', 'L1', 'NS1']);

    // Vlastní značka postele ve střední podrobnosti: obrys a úhlopříčka přikrývky.
    const typeId = must(list.items.find((i) => i.id === bed)).typeId;
    const now = c.ai.call<{ custom: boolean; width: number; depth: number }>('item.symbol', {
      typeId,
      detail: 'medium',
    });
    expect(now.custom).toBe(false);
    const [w, d] = [now.width, now.depth];
    const outline = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: d },
      { x: 0, y: d },
    ];
    c.ai.call('itemType.setSymbol', {
      typeId,
      detail: 'medium',
      shapes: [
        { kind: 'line', points: outline, closed: true, role: 'outline' },
        {
          kind: 'line',
          points: [
            { x: 0, y: 700 },
            { x: w, y: d },
          ],
          closed: false,
          role: 'inner',
        },
      ],
    });
    const custom = c.ai.call<{ custom: boolean; shapes: unknown[] }>('item.symbol', {
      typeId,
      detail: 'medium',
    });
    expect(custom).toMatchObject({ custom: true });
    expect(custom.shapes).toHaveLength(2);
    c.ai.call('itemType.resetSymbol', { typeId });
    expect(c.ai.call<{ custom: boolean }>('item.symbol', { typeId, detail: 'medium' }).custom).toBe(false);
  });

  it(`STAV-predmety P3 2–3 / komodu otočit o 90° a nástěnnou poličku zvednout nad podlahu`, () => {
    const c = start();
    room(c);
    const at = { storeyId: c.storeyId, point: { x: 2000, y: 2000 } };
    const [dresser] = c.ai.call<string[]>('item.place', { template: 'dresser', ...at });
    c.ai.call('item.rotate90', { itemIds: [dresser] });
    c.ai.call('item.update', { itemId: dresser, elevation: 300 });
    const it = must(
      c.ai.call<Listing & { items: { rotation: number; elevation: number }[] }>('item.list', {}).items[0],
    );
    expect(it).toMatchObject({ rotation: 90, elevation: 300 });
    expect(c.ai.raw('item.rotate90', {}).ok).toBe(false);
  });
});
