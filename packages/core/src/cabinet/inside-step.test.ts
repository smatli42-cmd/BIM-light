// Pokyn uživatele 2026-12-27 (rychlé skládání skříně): klik na ikonu přidá jednu věc doprostřed, další klik další
// a řada je vždy souměrná; ubírání po jedné zpět. Příkaz cabinet.stepInside.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { fixture } from '../testing/fixture.ts';
import type { StepKind } from './inside-step.ts';
import { cabinetRails } from './rails.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

const P = 'pokyn uživatele 2026-12-27 / rychlé skládání';

/** Prázdná skříň, světlost 1 800 × 2 200 (desky 18). */
function empty() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1836, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0 },
  });
  const cabinetId = id as string;
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const step = (kind: StepKind, paths?: GridPath[], remove?: boolean) =>
    f.run('cabinet.stepInside', { cabinetId, kind, ...(paths && { paths }), ...(remove && { remove }) });
  const set = (path: GridPath, p: object) => f.run('cabinet.setSpace', { cabinetId, path, ...p });
  const spaces = () => laidSpaces(c()).spaces;
  const widths = () => spaces().map((s) => Math.round(s.rect.x1 - s.rect.x0));
  const heights = () => spaces().map((s) => Math.round(s.rect.z1 - s.rect.z0));
  const n = (role: string) => c().boards.filter((b) => b.role === role).length;
  const shelfGaps = () => {
    const zs = c().boards.filter((b) => b.role === 'shelfAdjustable');
    const at = [...zs.map((b) => b.z)].sort((a, b) => a - b);
    return at.map((z, i) => Math.round(z - (i ? (at[i - 1] as number) + 18 : 18)));
  };
  return { f, cabinetId, c, step, set, spaces, widths, heights, n, shelfGaps };
}

describe(`${P}: příčky a pevné police`, () => {
  it(`${P} 1, 2: tři kliky na Příčku = čtyři stejné šířky, žádné vnoření; každý klik jeden krok Zpět`, () => {
    const s = empty();
    const [bar] = s.step('divider');
    expect(s.c().boards.find((b) => b.id === bar)).toMatchObject({ gen: 'bar:r:0' });
    expect(s.widths()).toEqual([891, 891]);
    s.step('divider');
    expect(s.widths()).toEqual([588, 588, 588]);
    s.step('divider');
    expect(new Set(s.spaces().map((x) => (x.rect.x1 - x.rect.x0).toFixed(3)))).toEqual(new Set(['436.500']));
    expect(s.spaces().map((x) => x.path)).toEqual([[0], [1], [2], [3]]);
    s.f.editor.undo();
    expect(s.widths()).toEqual([588, 588, 588]);
    // Rovnoměrné dělení drží i po změně šířky skříně.
    s.f.run('cabinet.setCorpus', { cabinetId: s.cabinetId, width: 1536 });
    expect(s.widths()).toEqual([488, 488, 488]);
  });

  it(`${P} 1, 2: vybraná přihrádka se dělí uvnitř a sousedy to neposune`, () => {
    const s = empty();
    s.step('divider');
    s.step('divider', [[1]]);
    s.step('divider', [[1]]);
    expect(s.widths()).toEqual([891, 285, 285, 285]);
  });

  it(`${P} 2: obsah přihrádek zůstane; stejné sloupce dostanou stejný nový, různé prázdný`, () => {
    const s = empty();
    s.set([], { front: 'door', shelves: 2 });
    s.step('divider');
    s.step('divider');
    expect(s.spaces().map((x) => [x.panel.front, x.panel.shelves])).toEqual(Array(3).fill(['door', 2]));
    s.set([0], { front: 'drawers', drawers: 4 });
    s.step('divider');
    expect(s.spaces().map((x) => x.panel.front)).toEqual(['drawers', 'door', 'door', 'none']);
    expect(s.spaces()[0]?.panel.drawers).toBe(4);
  });

  it(`${P} 3: tři kliky na Pevnou polici = čtyři stejné výšky`, () => {
    const s = empty();
    for (let i = 0; i < 3; i++) s.step('fixedShelf');
    expect(s.n('shelfFixed')).toBe(3);
    expect(new Set(s.heights()).size).toBe(1);
    expect(s.spaces()).toHaveLength(4);
  });

  it(`${P} 3: pevná police nad celou řadou sloupců přibude v každém sloupci stejně`, () => {
    const s = empty();
    s.step('divider');
    s.step('fixedShelf');
    s.step('fixedShelf');
    expect(s.n('shelfFixed')).toBe(4);
    expect(new Set(s.heights()).size).toBe(1);
  });

  it(`${P} 4: ubrání vrátí o jednu a srovná; na nule se nic nezmění a příkaz řekne proč`, () => {
    const s = empty();
    for (let i = 0; i < 3; i++) s.step('divider');
    s.step('divider', undefined, true);
    expect(s.widths()).toEqual([588, 588, 588]);
    s.step('divider', undefined, true);
    s.step('divider', undefined, true);
    expect(s.widths()).toEqual([1800]);
    const before = s.f.model;
    const r = s.f.editor.execute('cabinet.stepInside', {
      cabinetId: s.cabinetId,
      kind: 'divider',
      remove: true,
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).toContain('není co ubrat');
    expect(s.f.model).toBe(before);
  });

  it(`${P} 4: ubere se prázdná přihrádka, obsazené zůstanou i s dílci`, () => {
    const s = empty();
    s.step('divider');
    s.step('divider');
    s.set([0], { shelves: 1 });
    s.set([2], { front: 'drawers', drawers: 2 });
    const fronts = s.c().boards.filter((b) => b.role === 'drawerFront');
    s.step('divider', undefined, true);
    expect(s.spaces().map((x) => [x.panel.shelves, x.panel.front])).toEqual([
      [1, 'none'],
      [0, 'drawers'],
    ]);
    const now = s.c().boards.filter((b) => b.role === 'drawerFront');
    expect(now.map((b) => b.id)).toEqual(fronts.map((b) => b.id));
    // Prázdná je první: zůstane obsah druhé.
    s.set([0], { shelves: 0 });
    s.step('divider', undefined, true);
    expect(s.spaces().map((x) => x.panel.front)).toEqual(['drawers']);
  });

  it(`${P} 4: sloupce s pevnými policemi se ubírají také`, () => {
    const s = empty();
    s.step('divider');
    s.step('fixedShelf');
    s.step('divider', undefined, true);
    expect([s.spaces().length, s.n('shelfFixed')]).toEqual([2, 1]);
  });

  it(`${P} 4: přihrádka se spotřebičem zůstane i se spotřebičem na nové cestě`, () => {
    const s = empty();
    s.step('divider');
    s.step('divider');
    const mount = { kind: 'slot', cabinetId: s.cabinetId, path: [2] };
    const [item] = s.f.run('item.place', { template: 'oven', mount });
    s.step('divider', undefined, true);
    expect(s.spaces()).toHaveLength(2);
    expect(s.f.model.items[item as string]?.mount).toMatchObject({ path: [1] });
  });
});

describe(`${P}: ruční posuny, víc přihrádek, obsah`, () => {
  it(`${P} 8: srovná se jen řada, do které se přidává, i když vznikla kliky myší`, () => {
    const s = empty();
    const add = (kind: string, x: number, z: number) =>
      s.f.run('cabinet.addInside', { cabinetId: s.cabinetId, kind, point: { x, z } });
    add('divider', 618, 1000);
    add('fixedShelf', 200, 700);
    add('divider', 1500, 1000);
    const left = s.heights().slice(0, 2);
    s.step('divider');
    expect(new Set(s.widths())).toEqual(new Set([437, 436].filter((w) => s.widths().includes(w))));
    expect(s.spaces()).toHaveLength(5);
    expect(s.heights().slice(0, 2)).toEqual(left);
  });

  it(`${P} 8: příčka posunutá číslem se srovná, zamčená zámkem krok odmítne`, () => {
    const s = empty();
    const [bar] = s.step('divider');
    s.f.run('cabinet.setBoard', { cabinetId: s.cabinetId, boardId: bar, x: 300 });
    s.step('divider');
    const xs = s.c().boards.filter((b) => b.gen?.startsWith('bar:'));
    expect(xs.map((b) => Math.round(b.x))).toEqual([606, 1212]);
    s.f.run('cabinet.setBoard', { cabinetId: s.cabinetId, boardId: bar, locked: true });
    const r = s.f.editor.execute('cabinet.stepInside', { cabinetId: s.cabinetId, kind: 'divider' });
    expect(!r.ok && r.error.message).toContain('zamčená');
  });

  it(`${P} 3, 4: nastavitelné police rovnoměrně, i když předtím stály v ručních výškách`, () => {
    const s = empty();
    const point = { x: 900, z: 300 };
    s.f.run('cabinet.addInside', { cabinetId: s.cabinetId, kind: 'shelf', point });
    s.step('shelf');
    s.step('shelf');
    expect(s.n('shelfAdjustable')).toBe(3);
    expect(Math.max(...s.shelfGaps()) - Math.min(...s.shelfGaps())).toBeLessThanOrEqual(1);
    s.step('shelf', undefined, true);
    expect(s.n('shelfAdjustable')).toBe(2);
    expect(Math.max(...s.shelfGaps()) - Math.min(...s.shelfGaps())).toBeLessThanOrEqual(1);
  });

  it(`${P} 3: výsuvná police po jedné, přidat i ubrat`, () => {
    const s = empty();
    s.step('pullout');
    s.step('pullout');
    expect(s.spaces()[0]?.panel.pullOuts).toBe(2);
    s.step('pullout', undefined, true);
    expect(s.spaces()[0]?.panel.pullOuts).toBe(1);
  });

  it(`${P} 6: šatní tyč jedna na přihrádku, dvě nad sebou, výsuvná; ubírá se po jedné`, () => {
    const s = empty();
    const rails = () => cabinetRails(s.c()).map((r) => r.kind);
    s.step('rail');
    expect(s.f.editor.execute('cabinet.stepInside', { cabinetId: s.cabinetId, kind: 'rail' }).ok).toBe(false);
    s.step('railPair');
    s.step('railPullout');
    expect(rails()).toEqual(['fixed', 'fixed', 'pullout']);
    s.step('rail', undefined, true);
    s.step('railPullout', undefined, true);
    expect(rails()).toEqual(['fixed']);
  });

  it(`${P} 6: rozdělit jen čelo – bez desky, stejné výšky, police za čelem se neztratí`, () => {
    const s = empty();
    s.set([], { front: 'door', shelves: 3 });
    s.step('frontSplit');
    s.step('frontSplit');
    expect([s.n('door'), s.n('shelfFixed'), new Set(s.heights()).size]).toEqual([3, 0, 1]);
    s.step('frontSplit', undefined, true);
    s.step('frontSplit', undefined, true);
    expect([s.n('door'), s.spaces()[0]?.panel.shelves]).toEqual([1, 3]);
  });

  it(`${P} 8: víc vybraných přihrádek naráz je jeden krok Zpět`, () => {
    const s = empty();
    s.step('divider');
    s.step('divider');
    s.step('shelf', [[0], [2]]);
    expect(s.spaces().map((x) => x.panel.shelves)).toEqual([1, 0, 1]);
    s.f.editor.undo();
    expect(s.n('shelfAdjustable')).toBe(0);
  });
});
