import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { SLABS_SOURCE } from '../schedule/source-slabs.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { drawView } from '../view/draw-view.ts';
import { putElements } from '../model/update.ts';
import { slabArea } from './geometry.ts';
import { followSlabs } from './link.ts';
import { getSlab } from './queries.ts';

const typeNamed = (f: Fixture, name: string) =>
  Object.values(f.model.slabTypes).find((t) => t.name === name)!.id;
const rect = (f: Fixture) =>
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(4000, 3000),
  });
const right = (f: Fixture, ids: readonly string[]) =>
  ids.find((w) => f.wall(w).path.start.x === 4000 && f.wall(w).path.end.x === 4000)!;
const roomAt = (f: Fixture, x: number, y: number) =>
  f.run('room.create', { storeyId: f.storeyId, point: vec(x, y) })[0] as string;
const floorIn = (f: Fixture, roomId: string) =>
  f.run('slab.create', { storeyId: f.storeyId, typeId: typeNamed(f, 'Podlaha anhydrit 150'), roomId })[0]!;
const fromWalls = (f: Fixture, wallIds: readonly string[]) =>
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: typeNamed(f, 'ŽB strop 250'),
    walls: { wallIds },
  })[0]!;
const m2 = (f: Fixture, id: string) => Math.round(slabArea(getSlab(f.model, id)) / 1e4) / 100;
const maxX = (f: Fixture, id: string) =>
  Math.round(Math.max(...getSlab(f.model, id).outline.map((p) => p.x)));

describe('desky – vazba: podlaha patří místnosti (základ 14, Revit podlaha z hranice místnosti)', () => {
  it('desky – vazba 1: podlaha podle místnosti má obrys místnosti a vazbu room', () => {
    const f = fixture();
    rect(f);
    const s = floorIn(f, roomAt(f, 2000, 1500));
    expect(m2(f, s)).toBe(12);
    expect(getSlab(f.model, s).link).toMatchObject({ kind: 'room' });
    expect(getSlab(f.model, s).slabFunction).toBe('floor');
  });

  it('desky – vazba 1: posun stěny → obrys podlahy se změní', () => {
    const f = fixture();
    const walls = rect(f);
    const s = floorIn(f, roomAt(f, 2000, 1500));
    f.run('wall.move', { wallIds: [right(f, walls)], vector: vec(1000, 0) });
    expect(maxX(f, s)).toBe(5000);
    expect(m2(f, s)).toBe(15);
  });

  it('desky – vazba 4: nová příčka podlahu vázanou na místnost zmenší (podlahy jsou po místnostech)', () => {
    const f = fixture();
    rect(f);
    const s = floorIn(f, roomAt(f, 1000, 1500));
    f.line(vec(2000, 0), vec(2000, 3000), { typeId: f.type('Příčka 100'), referenceLine: 'axis' });
    expect(m2(f, s)).toBe(5.85);
  });

  it('desky – vazba 1: sloup v místnosti = ostrov podlahy (plocha bez něj)', () => {
    const f = fixture();
    rect(f);
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Příčka 100'),
      a: vec(1800, 1300),
      b: vec(2200, 1700),
    });
    const s = floorIn(f, roomAt(f, 500, 500));
    expect(getSlab(f.model, s).holes).toHaveLength(1);
    expect(m2(f, s)).toBeLessThan(12);
  });

  it('desky – vazba 2: nosná deska podle stěn se po posunu stěny přepočítá', () => {
    const f = fixture();
    const walls = rect(f);
    const s = fromWalls(f, walls);
    expect(getSlab(f.model, s).edges?.map((e) => e.link?.reference)).toEqual([
      'face',
      'face',
      'face',
      'face',
    ]);
    f.run('wall.move', { wallIds: [right(f, walls)], vector: vec(-500, 0) });
    expect(maxX(f, s)).toBe(3500);
  });

  it('desky – vazba 2: smazaná místnost vazbu zruší, deska zůstane', () => {
    const f = fixture();
    rect(f);
    const r = roomAt(f, 2000, 1500);
    const s = floorIn(f, r);
    f.run('selection.delete', { roomIds: [r] });
    expect(getSlab(f.model, s).link).toBeUndefined();
    expect(m2(f, s)).toBe(12);
  });
});

describe('navrh-deska-sleduje-steny / 6: úprava tvaru ani posun vazbu nezamyká (mění rozhodnutí 2026-11-27)', () => {
  const linked = (f: Fixture, id: string) => (getSlab(f.model, id).edges ?? []).filter((e) => e.link).length;

  it('navrh-deska-sleduje-steny / 3.2 bod 4: posun bodu podlahy → vazby podle dotyku, stěna dál táhne své hrany', () => {
    const f = fixture();
    const walls = rect(f);
    const s = floorIn(f, roomAt(f, 2000, 1500));
    const i = getSlab(f.model, s).outline.findIndex((p) => p.x > 3999 && p.y > 2999);
    f.run('slab.moveVertex', { slabId: s, index: i, point: vec(3500, 3000) });
    expect(getSlab(f.model, s).link).toBeUndefined();
    // Šikmá hrana se stěny nedotýká, levá, horní a spodní ano.
    expect(linked(f, s)).toBe(3);
    f.run('wall.move', {
      wallIds: [walls.find((w) => f.wall(w).path.start.x === 0 && f.wall(w).path.end.x === 0)!],
      vector: vec(-1000, 0),
    });
    expect(Math.round(Math.min(...getSlab(f.model, s).outline.map((p) => p.x)))).toBe(-1000);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 4: posun samotné desky vazbu přepočítá podle dotyku (hrany mimo stěnu se uvolní)', () => {
    const f = fixture();
    const walls = rect(f);
    const s = fromWalls(f, walls);
    expect(linked(f, s)).toBe(4);
    const r = f.editor.execute('slab.move', { slabIds: [s], vector: vec(1000, 0) });
    expect(r.ok && r.notes?.join()).toMatch(/: 2 hrany se přestaly dotýkat stěny/);
    // Horní a spodní hrana leží dál na lících, levá a pravá ne.
    expect(linked(f, s)).toBe(2);
    f.run('slab.move', { slabIds: [s], vector: vec(-1000, 0) });
    expect(linked(f, s)).toBe(4);
    f.run('wall.move', { wallIds: [right(f, walls)], vector: vec(500, 0) });
    expect(maxX(f, s)).toBe(4500);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 11: kopie desky se třemi stěnami drží jejich kopie, hrana čtvrté je volná', () => {
    const f = fixture();
    const walls = rect(f);
    const s = fromWalls(f, walls);
    const three = walls.filter((w) => w !== right(f, walls));
    const made = f.run('selection.copy', { slabIds: [s], wallIds: three, vector: vec(0, 9000) });
    const copy = getSlab(
      f.model,
      made.find((id) => f.model.elements[id]?.category === 'slab')!,
    );
    const { edges = [], outline } = copy;
    expect(edges).toHaveLength(outline.length);
    const held = edges.flatMap((e) => e.link?.wallIds ?? []);
    expect(held.sort()).toEqual(made.filter((id) => f.model.elements[id]?.category === 'wall').sort());
    expect(held).toHaveLength(3);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 6: zrušení vazby odpojí hrany (zámek), obnovení je naváže dotykem', () => {
    const f = fixture();
    const walls = rect(f);
    const s = fromWalls(f, walls);
    // Uživatel vazbu zrušil sám, upozornění „přestala se dotýkat“ by bylo plané.
    const r = f.editor.execute('slab.unlink', { slabIds: [s] });
    expect(r.ok && (r.notes ?? []).join()).not.toMatch(/dotýkat/);
    expect(linked(f, s)).toBe(0);
    f.run('wall.move', { wallIds: [right(f, walls)], vector: vec(500, 0) });
    expect(maxX(f, s)).toBe(4000);
    f.run('slab.linkByContact', { slabIds: [s] });
    expect(linked(f, s)).toBe(0);
    f.run('slab.restoreLink', { slabId: s });
    expect(linked(f, s)).toBe(3);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 11: kopie samotné desky má vazby podle dotyku v novém místě (žádné)', () => {
    const f = fixture();
    const s = fromWalls(f, rect(f));
    const [c] = f.run('slab.move', { slabIds: [s], vector: vec(0, 5000), copy: true });
    expect(linked(f, c!)).toBe(0);
    expect(linked(f, s)).toBe(4);
  });

  it('desky – vazba 6: ruční deska jde navázat na místnost i na stěny', () => {
    const f = fixture();
    const walls = rect(f);
    const r = roomAt(f, 2000, 1500);
    const [s] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: typeNamed(f, 'Podlaha anhydrit 150'),
      rect: { a: vec(500, 500), b: vec(1500, 1500) },
    });
    f.run('slab.linkRoom', { slabId: s!, roomId: r });
    expect(m2(f, s!)).toBe(12);
    f.run('slab.linkWalls', { slabId: s!, wallIds: walls });
    expect(getSlab(f.model, s!).link).toBeUndefined();
    expect(getSlab(f.model, s!).edges?.every((e) => e.link)).toBe(true);
  });
});

describe('zkušební stavby 8-4: smazaná příčka spojí dvě místnosti s podlahou', () => {
  const scene = () => {
    const f = fixture();
    rect(f);
    const wall = f.line(vec(2000, 0), vec(2000, 3000), {
      typeId: f.type('Příčka 100'),
      referenceLine: 'axis',
    });
    const rooms = [roomAt(f, 1000, 1500), roomAt(f, 3000, 1500)] as const;
    const floors = rooms.map((r) => floorIn(f, r));
    return { f, rooms, floors, r: f.editor.execute('wall.delete', { wallIds: [wall] }) };
  };

  it('podlaha nadbytečné místnosti se ve výkazu nepočítá podruhé a program na ni upozorní', () => {
    const { f, rooms, r } = scene();
    expect(allRoomGeometry(f.model).get(rooms[1])?.state).toBe('redundant');
    const filter = { storeyIds: [], statuses: [], variants: 'main' };
    const rows = SLABS_SOURCE.rows(f.model, { filter, minOpeningArea: 0 } as never);
    expect(rows).toHaveLength(1);
    expect(r.ok && r.notes?.join(' ')).toContain('je po spojení nadbytečná');
  });

  it('když podlahu platné místnosti smažu, zbylá se počítá', () => {
    const { f, floors } = scene();
    f.run('selection.delete', { slabIds: [floors[0]] });
    const filter = { storeyIds: [], statuses: [], variants: 'main' };
    expect(SLABS_SOURCE.rows(f.model, { filter, minOpeningArea: 0 } as never)).toHaveLength(1);
  });

  it('prostor má barvu platné místnosti, nadbytečná ho nepřekreslí', () => {
    const { f, rooms } = scene();
    const categoryId = Object.keys(f.model.roomCategories)[0] as string;
    rooms.forEach((roomId) => f.run('room.update', { roomId, categoryId }));
    const filled = drawView(f.model, f.viewId).primitives.filter((p) => p.source?.role === 'výplň místnosti');
    expect(new Set(filled.map((p) => p.source?.elementId))).toEqual(new Set([rooms[0]]));
  });
});

describe('nález z praxe 2026-12-30: podlaha se změní při nesouvisející úpravě', () => {
  const N = 'základ 14 / nález z praxe 2026-12-30';

  /** Podlaha uložená se zastaralým obrysem (2 m² navíc) a po ní nesouvisející nebo související úprava. */
  function stale(change: (f: Fixture, walls: readonly string[]) => void) {
    const f = fixture();
    const walls = rect(f);
    const id = floorIn(f, roomAt(f, 2000, 1500));
    const s = getSlab(f.model, id);
    const old = { ...s, outline: [vec(0, 0), vec(4000, 0), vec(4000, 3500), vec(0, 3500)] };
    const before = putElements(f.model, [old]);
    change(f, walls);
    const after = putElements(f.model, [old]);
    const notes: string[] = [];
    const m = followSlabs(before, after, notes);
    return { notes: notes.join(' '), area: slabArea(getSlab(m, id)) / 1e6 };
  }

  it(`${N}: zastaralý obrys se přepočítá a program to řekne i s plochami`, () => {
    const r = stale((f) => f.line(vec(9000, 0), vec(9000, 3000)));
    expect(r.area).toBeCloseTo(12, 3);
    expect(r.notes).toMatch(/dřívější verze programu.*plocha 14,00 → 12,00 m²/);
  });

  it(`${N}: změna stěn té místnosti upozornění nedá`, () => {
    const r = stale((f, walls) => f.run('wall.move', { wallIds: [right(f, walls)], vector: vec(1000, 0) }));
    expect(r.area).toBeCloseTo(15, 3);
    expect(r.notes).toBe('');
  });
});
