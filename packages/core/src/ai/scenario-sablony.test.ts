// AI scénář – vlastní šablona předmětu jako data (docs/navrh-p2b-sablony.md PS2, docs/navrh-jednotny-predmet.md
// J6): AI jen JSON voláními založí šablonu konferenčního stolku (příklad 4.3), předem ji spočítá, vloží kus,
// změní míru, odebere polici změnou šablony (hlášky), smazání použité šablony dostane chybu. J6: šablona el.
// zásuvky s uložením faceSide vyřízne krabici do boku skříňky.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { COFFEE_TABLE, SIDE_SOCKET } from '../samples/item-template-defs.ts';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-p2b-sablony / PS2';
const J6 = 'navrh-jednotny-predmet / J6';

interface ItemRow {
  id: string;
  params: Record<string, number>;
  size: { width: number; depth: number; height: number };
  stale?: { message: string };
  mount: { kind: string; side?: string; u?: number; v?: number };
  rotation: number;
  cutouts?: { host: { board?: string[] }; width: number; depth: number; x: number; y: number }[];
}
const items = (c: ReturnType<typeof start>) => c.ai.call<{ items: ItemRow[] }>('item.list', {}).items;
const row = (c: ReturnType<typeof start>, id: string) => must(items(c).find((r) => r.id === id));

describe(`AI scénář: ${P} – šablona jako data`, () => {
  it(`${P} / stolek 4.3: evaluate předem, create, place, změna šířky, update bez police, smazání použité`, () => {
    const c = start();
    const ev = c.ai.call<{ parts: { part: string; cut: boolean }[]; envelope: { w: number }; issues: [] }>(
      'itemTemplate.evaluate',
      { definition: COFFEE_TABLE },
    );
    expect(ev.issues).toEqual([]);
    expect(ev.parts.filter((p) => p.part === 'n')).toHaveLength(4);
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: COFFEE_TABLE });
    const list = c.ai.call<{ id: string; custom?: boolean }[]>('item.templates');
    expect(list.find((t) => t.id === tid)).toMatchObject({ custom: true });

    const [st] = c.ai.call<string[]>('item.place', {
      template: tid,
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
    });
    expect(row(c, must(st)).size).toMatchObject({ width: 1200, depth: 600, height: 420 });
    c.ai.call('item.update', { itemId: st, params: { šířka: 1500 } });
    expect(row(c, must(st)).size.width).toBe(1500);
    expect(c.ai.raw('item.update', { itemId: st, params: { šířka: 2500 } }).ok).toBe(false);

    const noShelf = {
      ...COFFEE_TABLE,
      params: COFFEE_TABLE.params.filter((p) => p.key !== 'police'),
      parts: COFFEE_TABLE.parts.filter((p) => p.id !== 'p'),
    };
    const up = c.ai.raw('itemTemplate.update', { id: tid, definition: noShelf });
    expect(up.notes?.join(' ')).toMatch(/police odebrána/);
    expect(row(c, must(st)).params).not.toHaveProperty('police');
    expect(row(c, must(st)).params['šířka']).toBe(1500);

    const narrow = {
      ...noShelf,
      params: noShelf.params.map((p) => (p.key === 'šířka' ? { ...p, max: 1400 } : p)),
    };
    const clamp = c.ai.raw('itemTemplate.update', { id: tid, definition: narrow });
    expect(clamp.notes?.join(' ')).toMatch(/šířka 1500 → 1400/);
    expect(row(c, must(st)).size.width).toBe(1400);

    const usage = c.ai.call<{ items: { id: string }[] }[]>('itemTemplate.usage', { id: tid });
    expect(usage[0]?.items.map((i) => i.id)).toEqual([st]);
    const del = c.ai.raw('itemTemplate.delete', { id: tid });
    expect(del.ok).toBe(false);
    expect(del.error?.message).toMatch(/používají typy/);
  });

  it(`${P} / kus, který po změně šablony neprojde kontrolou, drží starý tvar a nese chybu`, () => {
    const c = start();
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: COFFEE_TABLE });
    const [st] = c.ai.call<string[]>('item.place', {
      template: tid,
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      params: { výška: 300 },
    });
    // Police výš: 250 + 2·40 < 300 neplatí → kus drží starý tvar (výška 300) a nese chybu.
    const high = { ...COFFEE_TABLE, derived: [{ key: 'z_police', formula: '250' }] };
    const r = c.ai.raw('itemTemplate.update', { id: tid, definition: high });
    expect(r.ok).toBe(true);
    expect(r.notes?.join(' ')).toMatch(/Police musí být pod deskou/);
    const it2 = row(c, must(st));
    expect(it2.stale?.message).toMatch(/Police musí být pod deskou/);
    expect(it2.size.height).toBe(300);
    // Oprava mír kusu, která novou kontrolou projde, chybu zruší a kus dostane nový tvar.
    c.ai.call('item.update', { itemId: st, params: { výška: 420 } });
    const it3 = row(c, must(st));
    expect(it3.stale).toBeUndefined();
    expect(it3.size.height).toBe(420);
  });

  it(`${P} / create a place v jedné dávce = jeden krok Zpět`, () => {
    const newId = sequentialIds();
    const ai = new AiSession(createEmptyProject(newId, 'Dům'), { newId, stepPrefix: 'AI: ' });
    const before = ai.model;
    const storeyId = Object.keys(before.storeys)[0];
    ai.call('ai.batch', { action: 'begin', label: 'Stolek' });
    const made = ai.call('command.run', { name: 'itemTemplate.create', args: { definition: COFFEE_TABLE } });
    const tid = (made.data as { created: string[] }).created[0];
    const args = { template: tid, storeyId, point: { x: 0, y: 0 } };
    expect(ai.call('command.run', { name: 'item.place', args }).ok).toBe(true);
    expect(ai.call('ai.batch', { action: 'commit' }).data).toMatchObject({ steps: 1 });
    expect(Object.keys(ai.model.itemTemplates)).toHaveLength(1);
    expect(ai.call('history.undo').data).toMatchObject({ undone: 'AI: Stolek' });
    expect(ai.model).toBe(before);
  });

  it(`${P} / chybná definice: create vrátí chybu s cestou a znakem`, () => {
    const c = start();
    const bad = { ...COFFEE_TABLE, derived: [{ key: 'z_police', formula: '150 +' }] };
    const r = c.ai.raw('itemTemplate.create', { definition: bad });
    expect(r.ok).toBe(false);
    expect(r.error?.message).toMatch(/derived/);
  });

  it(`${P} / šablona bez měr (pevný kvádr) se uloží a vloží – chybějící seznamy jsou prázdné`, () => {
    const c = start();
    const part = { id: 'k', name: 'Kostka', role: 'body', shape: { kind: 'box' } };
    const dims = { x: '0', y: '0', z: '0', dx: '400', dy: '400', dz: '400' };
    const definition = { name: 'Kostka', markPrefix: 'K', roles: [{ key: 'body', label: 'Těleso' }] };
    const [tid] = c.ai.call<string[]>('itemTemplate.create', {
      definition: { ...definition, parts: [{ ...part, ...dims }] },
    });
    const [k] = c.ai.call<string[]>('item.place', {
      template: tid,
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
    });
    expect(row(c, must(k)).size).toMatchObject({ width: 400, depth: 400, height: 400 });
    expect(c.ai.call<{ params: unknown[] }>('itemTemplate.get', { id: tid }).params).toEqual([]);
  });

  it(`${P} / duplicate a rename`, () => {
    const c = start();
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: COFFEE_TABLE });
    const [copy] = c.ai.call<string[]>('itemTemplate.duplicate', { id: tid });
    expect(c.ai.call<{ name: string }>('itemTemplate.get', { id: copy }).name).toBe(
      'Konferenční stolek s policí (2)',
    );
    c.ai.call('itemTemplate.rename', { id: copy, name: 'Stolek nízký' });
    expect(c.ai.call<{ name: string }>('itemTemplate.get', { id: copy }).name).toBe('Stolek nízký');
    c.ai.call('itemTemplate.delete', { id: copy });
    expect(c.ai.raw('itemTemplate.get', { id: copy }).ok).toBe(false);
  });
});

describe(`AI scénář: ${J6} – zásuvka do boku skříňky`, () => {
  it(`${J6} / šablona faceSide vyřízne krabici do levého boku, jiné uložení odmítne`, () => {
    const c = start();
    const [left] = room(c);
    const box = { width: 600, height: 870, depth: 600, plinth: 100 };
    const [cab] = c.ai.call<string[]>('cabinet.create', { wallId: left, point: { x: 200, y: 2000 }, ...box });
    const cabRow = () =>
      must(
        c.ai
          .call<{ id: string; boards: { id: string; gen?: string; cutouts?: { source?: string }[] }[] }[]>(
            'cabinet.list',
            { cabinetId: cab },
          )
          .at(0),
      );
    const bok = must(cabRow().boards.find((b) => b.gen === 'side-r'));
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: SIDE_SOCKET });
    const mount = { kind: 'face', side: 'side', host: { board: [cab, bok.id] }, u: 300, v: 600 };
    const [ez] = c.ai.call<string[]>('item.place', {
      template: tid,
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      mount,
    });
    const r = row(c, must(ez));
    expect(r.mount).toMatchObject({ kind: 'face', side: 'right', u: 300, v: 600 });
    expect(r.cutouts?.[0]).toMatchObject({ width: 60, depth: 60 });
    expect(r.cutouts?.[0]?.x).toBeCloseTo(300, 3);
    expect(r.cutouts?.[0]?.y).toBeCloseTo(600, 3);
    const cut = must(cabRow().boards.find((b) => b.id === bok.id)).cutouts;
    expect(cut?.map((x) => x.source)).toEqual([ez]);

    const onTop = c.ai.raw('item.update', { itemId: ez, mount: { kind: 'face', side: 'top' } });
    expect(onTop.ok).toBe(false);
    expect(onTop.error?.message).toMatch(/faceSide/);
    // Výřez přes hranu dílce je chyba (Rozhodl Code J3 2 platí i na svislém líci).
    const edge = c.ai.raw('item.update', { itemId: ez, mount: { ...mount, u: 10 } });
    expect(edge.ok).toBe(false);
    // Šablona bez uložení, které kus používá, se neuloží (jako u vložené rodiny v Revitu).
    const noSide = c.ai.raw('itemTemplate.update', {
      id: tid,
      definition: { ...SIDE_SOCKET, mounts: ['faceTop'] },
    });
    expect(noSide.ok).toBe(false);
    expect(noSide.error?.message).toMatch(/faceSide.*1 ks/);
  });
});
