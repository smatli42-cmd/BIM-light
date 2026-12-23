// Revize 2026-12-24: nástroj Výběr – tah celého výběru, čísla u úchopů, klávesy uprostřed posunu, dočasné kóty
// (docs/revize/2026-12-24-rozhrani.md, RR-96 až RR-111).
import { divisionAt, findWall, roomSurfaces, stationAt, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { newWallParams } from '../../../session/new-wall-height.ts';
import { Session } from '../../../session/session.ts';
import { Controller } from '../../controller.ts';
import { tempDimViews } from '../../temp-layout.ts';
import { editTemp } from '../../value-edit.ts';
import { sampleSession } from '../../../testing/section-driver.ts';
import { TempDimDragMode } from './dim-drag.ts';
import { WallOutlineVertexMode } from './outline-vertex-mode.ts';
import { AddPointMode } from './wall-modes.ts';

const I = 'pravidla-interakce / Výběr';
const pt = (x: number, y: number): Vec2 => ({ x, y });
type Mods = { shift?: boolean; alt?: boolean };

/** Půdorys 0,1 px/mm ovládaný body v mm. */
function plan() {
  const s = new Session();
  s.viewport.s = 0.1;
  const c = new Controller(s);
  const raw = (p: Vec2, m: Mods) => ({
    ...s.viewport.toScreen(p),
    button: 0,
    shift: !!m.shift,
    ctrl: false,
    alt: !!m.alt,
  });
  const make = (name: string, params: unknown): Id => {
    const r = s.run(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created[0] as Id;
  };
  const move = (p: Vec2, m: Mods = {}) => c.move(raw(p, m));
  const press = (p: Vec2, m: Mods = {}) => (move(p, m), c.down(raw(p, m)));
  const release = (p: Vec2, m: Mods = {}) => c.up(raw(p, m));
  const typeId = Object.keys(s.model.wallTypes)[0]!;
  return {
    /** Bod v mm jako vstup režimu (bez přichycení). */
    info: (p: Vec2) => {
      const q = raw(p, {});
      return { ...q, world: p, screen: { x: q.x, y: q.y } };
    },
    s,
    c,
    make,
    move,
    press,
    release,
    click: (p: Vec2, m: Mods = {}) => (press(p, m), release(p, m)),
    drag: (a: Vec2, b: Vec2, m: Mods = {}) => {
      press(a, m);
      move(pt((a.x + b.x) / 2, (a.y + b.y) / 2), m);
      move(b, m);
      release(b, m);
    },
    key: (key: string) => c.key({ key, shift: false, ctrl: false, alt: false }),
    wall: (a: Vec2, b: Vec2) =>
      make('wall.create', { storeyId: s.storeyId, typeId, path: { kind: 'line', start: a, end: b } }),
    path: (id: Id) => findWall(s.model, id)!.path,
    slab: (x: number) =>
      make('slab.create', {
        storeyId: s.storeyId,
        typeId: Object.keys(s.model.slabTypes)[0],
        outline: [pt(x, 1000), pt(x + 2000, 1000), pt(x + 2000, 3000), pt(x, 3000)],
      }),
    line: () =>
      make('draft.create', {
        storeyId: s.storeyId,
        shape: { kind: 'line', a: pt(0, -2000), b: pt(3000, -2000) },
      }),
  };
}

describe('revize rozhraní 2026-12-24: tah výběru', () => {
  it(`${I}: tah stěny vezme i vybranou desku, jedním krokem Zpět (RR-96)`, () => {
    const t = plan();
    const wall = t.wall(pt(0, 0), pt(6000, 0));
    const slab = t.slab(0);
    const before = t.s.model;
    t.s.selection.setKinds({ wallIds: [wall], slabIds: [slab] });
    t.drag(pt(3000, 100), pt(3000, -900), { alt: true });
    const y = (m: typeof before) => (m.elements[slab] as unknown as { outline: Vec2[] }).outline[0]!.y;
    expect(t.path(wall).start.y).toBeCloseTo(-1000);
    expect(y(t.s.model)).toBeCloseTo(y(before) - 1000);
    t.s.undo();
    expect(t.s.model).toBe(before);
  });

  it(`${I}: tah desky vezme i vybranou stěnu (RR-96)`, () => {
    const t = plan();
    const wall = t.wall(pt(0, 0), pt(6000, 0));
    const slab = t.slab(0);
    t.s.selection.setKinds({ wallIds: [wall], slabIds: [slab] });
    t.drag(pt(1000, 2000), pt(1500, 2000), { alt: true });
    expect(t.path(wall).start.x).toBeCloseTo(500);
  });

  it('katalog-kresleni: stěna kreslená v 1.NP sahá do 2.NP, i když se nástroj zapnul v 2.NP (RR-97)', () => {
    const { s, make } = plan();
    make('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    make('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    const first = s.storeyId;
    const second = Object.values(s.model.storeys).find((x) => x.elevation === 3000)!.id;
    const view = Object.values(s.model.views).find((v) => v.storeyId === second)!;
    s.setView(view.id);
    newWallParams(s);
    s.setView(Object.values(s.model.views).find((v) => v.storeyId === first)!.id);
    expect(s.storeyId).toBe(first);
    expect(newWallParams(s).height.top).toMatchObject({ kind: 'storey', storeys: 1 });
  });
});

describe('revize rozhraní 2026-12-24: úprava vybrané stěny', () => {
  const picked = () => {
    const t = plan();
    const wall = t.wall(pt(0, 0), pt(6000, 0));
    t.s.selection.only('wallIds', [wall]);
    return { ...t, wall };
  };

  it(`${I}: Delete uprostřed posunu uzlu posun ukončí, Backspace stěnu nesmaže (RR-98)`, () => {
    const t = picked();
    t.click(pt(6000, 0));
    t.move(pt(7000, 0));
    expect(t.s.tool.tracker()).toBeTruthy();
    t.key('Backspace');
    expect(t.s.model.elements[t.wall]).toBeDefined();
    t.key('Delete');
    expect(t.s.model.elements[t.wall]).toBeUndefined();
    expect(t.s.tool.tracker()).toBeNull();
  });

  it(`${I}: Shift+klik u líce vybrané stěny ji odebere z výběru (RR-99)`, () => {
    const t = picked();
    t.click(pt(3000, 10), { shift: true });
    expect(t.s.selection.walls).toEqual([]);
    expect(t.s.tool.tracker()).toBeNull();
  });

  it('katalog-kresleni 5: dvojklik u líce stěnu neposune (RR-100)', () => {
    const t = picked();
    const before = t.s.model;
    const p = pt(3000, 40);
    t.click(p);
    t.click(p);
    expect(t.s.model).toBe(before);
    expect(t.s.tool.tracker()).toBeNull();
  });

  it('standard-rucni-kresleni 2.4: číslo při posunu uzlu je délka stěny (RR-101)', () => {
    const t = picked();
    t.click(pt(6000, 0));
    t.move(pt(7030, 0));
    [...'4500'].forEach(t.key);
    expect(t.s.tool.tracker()?.[0]?.value).toBe('4500▏');
    t.key('Enter');
    expect(t.path(t.wall).end.x).toBeCloseTo(4500);
  });

  it('katalog-kresleni 5: „Přidat bod“ na oblouku měří po oblouku (RR-106)', () => {
    const t = plan();
    const typeId = Object.keys(t.s.model.wallTypes)[0]!;
    const arc = { kind: 'arc', start: pt(0, 0), end: pt(4000, 0), bulge: 1 } as const;
    const id = t.make('wall.create', { storeyId: t.s.storeyId, typeId, path: arc });
    const path = t.path(id);
    const p = stationAt(path, 1500).point;
    const at = t.info(p);
    const mode = new AddPointMode(t.s, id, at);
    mode.move(at);
    const mark = mode.overlay().markers![0]!;
    expect(Math.hypot(mark.x - p.x, mark.y - p.y)).toBeLessThan(6);
  });
});

describe('revize rozhraní 2026-12-24: 2D kresba a kóty', () => {
  it('standard-rucni-kresleni: tah kresby dosedne přesně na přichycený bod (RR-107)', () => {
    const t = plan();
    const wall = t.wall(pt(1003, 1007), pt(6003, 1007));
    const id = t.line();
    t.s.selection.only('draftIds', [id]);
    t.press(pt(1500, -2000));
    t.move(pt(1200, 0));
    const corner = t.path(wall).start;
    t.move(pt(corner.x + 20, corner.y + 20));
    t.release(pt(corner.x + 20, corner.y + 20));
    const shape = t.s.model.drafts[id]!.shape as unknown as { a: Vec2 };
    expect(shape.a.x + 1500).toBeCloseTo(corner.x, 6);
    expect(shape.a.y).toBeCloseTo(corner.y, 6);
  });

  it('standard-rucni-kresleni: zamčená kresba nemá úchyty ani neviditelné (RR-109)', () => {
    const t = plan();
    const id = t.line();
    t.s.run('draft.update', { draftIds: [id], locked: true });
    expect(t.s.model.drafts[id]!.locked).toBe(true);
    t.s.selection.only('draftIds', [id]);
    t.click(pt(3000, -2000));
    t.move(pt(3500, -2000));
    expect(t.s.tool.overlay().markers ?? []).toEqual([]);
  });

  it('katalog-kresleni 3: odtažená dočasná kóta patří jen svému výběru, Esc tah vrátí (RR-105)', () => {
    const t = plan();
    const a = t.wall(pt(0, 0), pt(6000, 0));
    const b = t.wall(pt(0, 4000), pt(6000, 4000));
    t.s.selection.only('wallIds', [a]);
    t.s.tempOffsets['len'] = 1200;
    expect(tempDimViews(t.s).length).toBeGreaterThan(0);
    t.s.selection.only('wallIds', [b]);
    expect(t.s.tempOffsets['len']).toBeUndefined();
  });

  it('katalog-kresleni 3: Esc během tahu dočasné kóty vrátí čáru na místo (RR-105)', () => {
    const t = plan();
    t.s.selection.only('wallIds', [t.wall(pt(0, 0), pt(6000, 0))]);
    const view = tempDimViews(t.s).find((v) => v.key === 'len')!;
    const mode = new TempDimDragMode(t.s, view, false, t.info(view.base));
    mode.move(t.info(pt(view.base.x, view.base.y + 2000)));
    expect(t.s.tempOffsets['len']).toBeDefined();
    mode.escape();
    expect(t.s.tempOffsets['len']).toBeUndefined();
  });

  it('katalog-kresleni 3.3: Enter na nezměněném čísle kóty nic nezapíše (RR-102)', () => {
    const t = plan();
    const wall = t.wall(pt(0, 0), pt(6000.4, 0));
    t.s.selection.only('wallIds', [wall]);
    const before = t.s.model;
    editTemp(
      t.s,
      tempDimViews(t.s).find((v) => v.key === 'len')!,
    );
    const edit = t.s.valueEdit!;
    edit.commit(edit.value);
    expect(t.s.model).toBe(before);
    edit.commit('5000');
    expect(t.path(wall).end.x).toBeCloseTo(5000);
  });

  it('STAV-steny-tvar: klik na uzel stěny z obrysu a Enter uzel neposune (RR-111)', () => {
    const t = plan();
    const points = [pt(0, 0), pt(6000, 0), pt(6000, 400), pt(0, 400)];
    const single = Object.values(t.s.model.wallTypes).find((w) => w.name === 'ŽB stěna 200')!;
    const wall = t.make('wall.fromOutline', {
      storeyId: t.s.storeyId,
      typeId: single.id,
      outline: { points, bulges: [0, 0, 0, 0] },
    });
    const before = JSON.stringify(t.s.model.elements[wall]);
    const near = t.info(pt(30, 20));
    const mode = new WallOutlineVertexMode(t.s, wall, 0, near);
    mode.up(near);
    mode.key({ key: 'Enter', shift: false, ctrl: false, alt: false });
    expect(JSON.stringify(t.s.model.elements[wall])).toBe(before);
  });

  it('navrh-deleni-ploch: díl líce, který Zpět zrušilo, nezůstane vybraný (RR-108)', () => {
    const s = sampleSession('deleni-steny');
    const face = Object.values(s.model.rooms)
      .flatMap((r) => roomSurfaces(s.model, r))
      .find((x) => x.place === 'wall' && x.wallId && x.side)!;
    const at = { roomId: face.roomId, wallId: face.wallId!, side: face.side! };
    const surface = `${at.wallId}:${at.side}`;
    const r = s.run('covering.divideGrid', { roomId: at.roomId, surface, zone: 0, cols: 2, rows: 1 });
    expect(r.ok).toBe(true);
    const part = divisionAt(s.model.rooms[at.roomId]!, surface).parts.at(-1)!.id;
    s.selection.only('roomIds', [at.roomId]);
    s.selection.face = { ...at, region: part };
    s.undo();
    expect(s.selection.face?.region).toBeUndefined();
  });
});

describe('revize rozhraní 2026-12-24: Delete uprostřed příkazu nad výběrem', () => {
  it.each(['move', 'copy', 'rotate', 'mirror', 'array'] as const)(
    `${I}: Delete při nástroji %s prvek smaže a nástroj skončí, pohyb myši nespadne (RR-115)`,
    (tool) => {
      const t = plan();
      const id = t.wall(pt(0, 0), pt(4000, 0));
      t.s.selection.only('wallIds', [id]);
      t.s.setTool(tool);
      t.click(pt(1000, 1000));
      t.move(pt(1500, 1200));
      t.key('Delete');
      expect(findWall(t.s.model, id)).toBeFalsy();
      expect(() => (t.move(pt(2000, 1500)), t.s.tool.overlay())).not.toThrow();
      expect(t.s.tool.id).toBe('select');
    },
  );
});
