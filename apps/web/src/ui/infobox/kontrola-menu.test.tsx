// Volby, které chyběly nebo byly jen na pravém tlačítku (docs/kontrola-menu.md, kapitoly 3 a 4): klik na tlačítko
// v panelu udělá totéž co příkaz, co na prvek nejde, se neukáže, a každá změna je jeden krok Zpět.
import { findSlab, findWall, type Id } from '@bim-light/core';
import { render, type ComponentChild } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { installPanelDom, panel as listPanel } from '../../testing/panel.tsx';
import { byId, El, fire, ids, must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { SheetTree } = await import('../sheet/SheetTree.tsx');
const { ContentLists } = await import('../content-list/ContentLists.tsx');
const { SelectedDimItems, WallDimSection } = await import('./DimItems.tsx');
const { RoomLeaderFields } = await import('./RoomLeaderFields.tsx');
const { SelectedWallsInfo } = await import('./WallInfo.tsx');
const { SlabEdgeFields } = await import('./SlabEdgeFields.tsx');
const { WallHeightFields } = await import('../WallHeightFields.tsx');
const { NewPanel } = await import('../window-panel/NewPanel.tsx');
const { setSlabEdge } = await import('../../session/slab-edge.ts');
const { windowUi } = await import('../../session/window-state.ts');
const { wallMenu } = await import('../../interaction/tools/select/menus.ts');

const T = 'kontrola-menu 3, 4';
const pt = (x: number, y: number) => ({ x, y });
const noop = () => undefined;

function make(s: Session, name: string, params: unknown): Id {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created[0] as Id;
}
const wall = (s: Session, a: [number, number], b: [number, number], bulge?: number) =>
  make(s, 'wall.create', {
    storeyId: s.storeyId,
    typeId: s.wallTypeId,
    autoConnect: true,
    path: {
      kind: bulge ? 'arc' : 'line',
      start: pt(...a),
      end: pt(...b),
      ...(bulge ? { bulge } : {}),
    },
  });

/** Vykreslí panel; `show` ho po změně překreslí a vrátí značky, které v něm jsou. */
function panel(view: () => ComponentChild) {
  const root = new El('div');
  const show = () => (act(() => render(view(), root as never)), ids(root));
  show();
  return {
    show,
    click: (id: string) => (act(() => fire(byId(root, id), 'click')), show()),
    pick: (id: string, value: string) => {
      const el = byId(root, id);
      el.value = value;
      act(() => fire(el, 'change'));
      return show();
    },
    text: (id: string) => {
      const read = (n: El): string => n.data + n.childNodes.map(read).join('');
      return read(byId(root, id));
    },
    fire: (id: string, type: string, extra = {}) => (act(() => fire(byId(root, id), type, extra)), show()),
  };
}

describe(`${T}: výkresy`, () => {
  const tree = (s: Session) => panel(() => <SheetTree s={s} selected={null} onPick={noop} onOpen={noop} />);

  it(`${T}: ⋯ › Smazat výkres smaže list jedním krokem Zpět; pravé tlačítko otevře tutéž nabídku`, () => {
    const s = new Session();
    const id = make(s, 'sheet.create', { folderId: null });
    const before = s.model;
    const p = tree(s);
    expect(p.show()).not.toContain('sheet-delete');
    p.click('row-more');
    p.click('sheet-delete');
    expect(s.model.sheets[id]).toBeUndefined();
    s.undo();
    expect(s.model).toBe(before);
    const row = must(p.show().find((x) => x.startsWith('sheet-row-')));
    expect(p.fire(row, 'contextmenu')).toContain('sheet-delete');
  });

  it(`${T}: Delete na řádku smaže výkres`, () => {
    const s = new Session();
    make(s, 'sheet.create', { folderId: null });
    const p = tree(s);
    const row = must(p.show().find((x) => x.startsWith('sheet-row-')));
    p.fire(row, 'keydown', { key: 'Delete' });
    expect(Object.keys(s.model.sheets)).toHaveLength(0);
  });

  it(`${T}: složka předem řekne, že výkresy zůstanou, a smaže se jen ona`, () => {
    const s = new Session();
    const folderId = make(s, 'sheetFolder.create', { name: 'Interiér', prefix: 'I' });
    const p = tree(s);
    p.click('row-more');
    expect(p.text('folder-delete')).toBe('Smazat prázdnou složku');
    const a = make(s, 'sheet.create', { folderId });
    const b = make(s, 'sheet.create', { folderId });
    p.show();
    expect(p.text('folder-delete')).toBe('Smazat jen složku (2 výkresy zůstanou bez složky)');
    const before = s.model;
    p.click('folder-delete');
    expect(s.model.sheetFolders[folderId]).toBeUndefined();
    expect([a, b].map((id) => s.model.sheets[id]?.folderId)).toEqual([null, null]);
    s.undo();
    expect(s.model).toBe(before);
  });
});

describe(`${T}: řezy a výkresy obkladu`, () => {
  it(`${T}: ⋯ › Duplikovat udělá kopii „(2)“ řezu i výkresu obkladu a otevře ji`, () => {
    const s = new Session();
    make(s, 'section.create', { start: pt(-1000, 2000), end: pt(9000, 2000) });
    const names = () => Object.values(s.model.sections).map((x) => x.name);
    const src = must(names()[0]);
    const p = contents(listPanel(() => <ContentLists s={s} />));
    p.more(`open-section-${src}`);
    p.click('cl-duplicate');
    expect(names()).toContain(`${src} (2)`);
    expect(s.model.sections[s.windows[s.active]?.sectionId ?? '']?.name).toBe(`${src} (2)`);
  });

  it(`${T}: ⋯ › Duplikovat u výkresu obkladu`, () => {
    const s = new Session();
    make(s, 'wall.rectangle', {
      storeyId: s.storeyId,
      typeId: s.wallTypeId,
      a: pt(0, 0),
      b: pt(4000, 3000),
    });
    const roomId = make(s, 'room.create', { storeyId: s.storeyId, point: pt(2000, 1500) });
    make(s, 'roomElevation.create', { roomId });
    const names = () => Object.values(s.model.roomElevations).map((x) => x.name);
    const p = contents(listPanel(() => <ContentLists s={s} />));
    p.more(`open-elevation-${must(names()[0])}`);
    p.click('cl-duplicate');
    const all = names();
    expect(all).toHaveLength(2);
    expect(all[1]).toBe(`${all[0]} (2)`);
  });
});

describe(`${T}: info box kóty`, () => {
  /** Tři stěny a dvě navazující kóty ve skupině zarovnání. */
  function chain() {
    const s = new Session();
    const walls = [0, 2000, 6000].map((x) => wall(s, [x, 0], [x, 3000]));
    const ref = (i: number) => ({ wallId: walls[i], face: 'ref' });
    const r = s.run('dimension.createSet', {
      items: [
        { kind: 'linear', refs: [ref(0), ref(1)] },
        { kind: 'linear', refs: [ref(1), ref(2)] },
      ],
      point: pt(3000, 4000),
      viewId: s.viewId,
    });
    if (!r.ok) throw new Error(r.error.message);
    s.selection.only('dimensionIds', [r.created[0] as Id]);
    return { s, walls, dim: () => must(s.model.dimensions[r.created[0] as Id]) };
  }

  it(`${T}: strana, doprostřed, skutečná hodnota a skupina; co nejde, není vidět`, () => {
    const { s, dim } = chain();
    const p = panel(() => <SelectedDimItems s={s} />);
    expect(p.show()).toEqual(['sel-dims-ungroup', 'sel-dims-equalize', 'sel-dims-flip']);
    expect(p.click('sel-dims-ungroup')).toEqual(['sel-dims-flip']);
    expect(dim().alignGroupId).toBeNull();
    const before = dim();
    p.click('sel-dims-flip');
    expect(dim()).not.toEqual(before);
    s.run('dimension.setText', { dimensionId: dim().id, text: 'cca 2 m' });
    s.run('dimension.setTextShift', { dimensionIds: [dim().id], shift: 300 });
    p.show();
    p.click('sel-dims-center');
    expect(dim().textShift ?? 0).toBe(0);
    p.click('sel-dims-restore');
    expect(dim().textOverride).toBeNull();
  });

  it(`${T}: Rozdělit rovnoměrně posune prostřední stěnu, jeden krok Zpět`, () => {
    const { s, walls } = chain();
    const before = s.model;
    const p = panel(() => <SelectedDimItems s={s} />);
    p.click('sel-dims-equalize');
    expect(findWall(s.model, must(walls[1]))?.path.start.x).toBeCloseTo(3000);
    s.undo();
    expect(s.model).toBe(before);
  });
});

describe(`${T}: info box stěny`, () => {
  const dims = (s: Session, ids: Id[]) =>
    panel(() => <WallDimSection s={s} walls={ids.flatMap((id) => findWall(s.model, id) ?? [])} />);

  it(`${T}: Okótovat celou stěnu i se všemi stěnami; přímá stěna nemá poloměr ani vyrovnání`, () => {
    const s = new Session();
    const id = wall(s, [0, 0], [6000, 0]);
    wall(s, [3000, 0], [3000, 3000]);
    s.selection.only('wallIds', [id]);
    const p = dims(s, [id]);
    expect(p.show()).toEqual(['wall-dims', 'wall-dim', 'wall-dim-walls']);
    p.click('wall-dim');
    const n = Object.keys(s.model.dimensions).length;
    expect(n).toBeGreaterThan(0);
    s.undo();
    p.show();
    p.click('wall-dim-walls');
    expect(Object.keys(s.model.dimensions).length).toBeGreaterThan(n);
  });

  it(`${T}: oblouková stěna – kóta poloměru a tětivy, Vyrovnat; nabídka pravého tlačítka má totéž`, () => {
    const s = new Session();
    const id = wall(s, [0, 0], [6000, 0], 0.3);
    s.selection.only('wallIds', [id]);
    const p = dims(s, [id]);
    p.click('wall-radius');
    p.click('wall-chord');
    expect(Object.values(s.model.dimensions).map((d) => d.kind)).toHaveLength(2);
    wallMenu(s, id, pt(0, 0));
    const labels = s.menu?.items.map((i) => i.label);
    for (const l of ['Vyrovnat stěnu', 'Kóta poloměru', 'Kóta tětivy']) expect(labels).toContain(l);
    expect(p.click('wall-straighten')).not.toContain('wall-radius');
    expect(findWall(s.model, id)?.path.kind).toBe('line');
  });

  it(`${T}: Odpojit vršek od desky je vidět jen u připojené stěny a výšku nezmění`, () => {
    const s = new Session();
    const id = wall(s, [0, 0], [4000, 0]);
    make(s, 'slab.create', {
      storeyId: s.storeyId,
      typeId: must(Object.values(s.model.slabTypes).find((t) => t.slabFunction === 'structure')).id,
      outline: [pt(-500, -500), pt(4500, -500), pt(4500, 3000), pt(-500, 3000)],
      topOffset: 2900,
    });
    const top = () => must(findWall(s.model, id)).height.top.kind;
    const p = panel(() => <WallHeightFields s={s} walls={[must(findWall(s.model, id))]} />);
    if (top() === 'slab') s.run('wall.detachTop', { wallIds: [id] });
    expect(p.show()).not.toContain('wall-detach-top');
    expect(s.run('wall.attachTop', { wallIds: [id] }).ok).toBe(true);
    p.show();
    const height = p.text('h-result').split(' mm')[0];
    expect(p.click('wall-detach-top')).not.toContain('wall-detach-top');
    expect(top()).not.toBe('slab');
    expect(p.text('h-result').split(' mm')[0]).toBe(height);
  });
});

describe(`${T}: hrana desky a nové okno`, () => {
  it(`${T}: vybraná hrana ukáže čáru stěny a odsazení; bez vybrané hrany pole nejsou`, () => {
    const s = new Session();
    const c: [number, number][] = [
      [0, 0],
      [4000, 0],
      [4000, 3000],
      [0, 3000],
    ];
    c.forEach((a, i) => wall(s, a, must(c[(i + 1) % 4])));
    const id = make(s, 'slab.create', {
      storeyId: s.storeyId,
      typeId: Object.keys(s.model.slabTypes)[0],
      outline: c.map((q) => pt(...q)),
    });
    s.selection.only('slabIds', [id]);
    const slab = () => must(findSlab(s.model, id));
    const p = panel(() => <SlabEdgeFields s={s} slab={slab()} />);
    expect(p.show()).toEqual(['slab-edge']);
    const link = () => slab().edges?.[1]?.link;
    expect(link()).toBeTruthy();
    expect(p.pick('slab-edge', '1')).toContain('slab-edge-reference');
    p.pick('slab-edge-reference', 'axis');
    expect(link()?.reference).toBe('axis');
    p.pick('slab-edge-offset', '50');
    p.fire('slab-edge-offset', 'blur');
    expect(link()).toMatchObject({ reference: 'axis', offset: 50 });
    setSlabEdge(s, id, null);
    expect(p.show()).toEqual(['slab-edge']);
  });

  it(`${T}: tlačítko Zrcadlit v panelu nového okna přepne totéž co mezerník`, () => {
    const s = new Session();
    s.setTool('window');
    const p = panel(() => <NewPanel s={s} kind="window" drafts={{}} />);
    p.click('new-window-mirror');
    expect(windowUi(s).mirror).toBe(true);
    s.tool.key?.({ key: ' ', shift: false, ctrl: false, alt: false });
    expect(windowUi(s).mirror).toBe(false);
  });

  it(`${T}: Vybrat stejný typ i tlačítkem v panelu stěny; jiný typ zůstane nevybraný`, () => {
    const s = new Session();
    const a = wall(s, [0, 0], [3000, 0]);
    const b = wall(s, [0, 5000], [3000, 5000]);
    s.wallTypeId = must(Object.keys(s.model.wallTypes).find((t) => t !== s.wallTypeId));
    wall(s, [0, 9000], [3000, 9000]);
    s.selection.only('wallIds', [a]);
    const p = panel(() => <SelectedWallsInfo s={s} walls={[must(findWall(s.model, a))]} />);
    p.click('wall-same-type');
    expect([...s.selection.walls].sort()).toEqual([a, b].sort());
  });

  it(`${T}: jeden z více lomů odkazové čáry místnosti odebere tlačítko; jediný lom má Rovnou čáru`, () => {
    const s = new Session();
    [0, 1, 2, 3].forEach((i) => {
      const c: [number, number][] = [
        [0, 0],
        [4000, 0],
        [4000, 3000],
        [0, 3000],
      ];
      wall(s, must(c[i]), must(c[(i + 1) % 4]));
    });
    const id = make(s, 'room.create', { storeyId: s.storeyId, point: pt(2000, 1500) });
    const elbows = [pt(5000, 1000), pt(5500, 2500)];
    s.run('room.setTagLeader', { roomIds: [id], on: true, elbows });
    const room = () => must(s.model.rooms[id]);
    const p = panel(() => <RoomLeaderFields s={s} r={room()} />);
    expect(p.show()).toContain('room-leader-elbow-1');
    p.click('room-leader-elbow-0');
    expect(room().tagLeader?.elbows).toEqual([pt(5500, 2500)]);
    expect(p.show()).not.toContain('room-leader-elbow-0');
    expect(p.show()).toContain('room-leader-straight');
  });
});
