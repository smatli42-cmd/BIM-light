// Kopie prvků mezi projekty (docs/STAV-kopie-mezi-projekty.md): balíček s plnými daty z jednoho projektu,
// vložení příkazem clipboard.paste do jiného – nová id, definice napárované nebo přidané, celistvý model.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { errors, pack, project, roomWalls, type Project } from './testing.ts';

/** Schodiště se skladbou „deska s obkladem“ z 1.NP do 2.NP (jako scéna schodiste-skladby). */
function stairProject(): { p: Project; stairId: Id } {
  const p = project(1, 'Zkouška schodiště');
  p.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [stairId] = p.run('stair.createPreset', {
    storeyId: p.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
    width: 1000,
    railings: 'left',
  });
  p.run('stair.setAssembly', { stairId, from: 'zb-deska-obklad' });
  return { p, stairId: stairId as Id };
}

describe('kopie mezi projekty', () => {
  it('kopie mezi projekty 2, 3: schodiště se skladbou přejde s typem, díly, materiály a zábradlím', () => {
    const { p, stairId } = stairProject();
    const pkg = pack(p, { ids: [stairId] });
    const t = project(2, 'Rodinný dům');
    const [copy] = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId, point: vec(5000, 5000) });
    const stair = t.model.stairs[copy as Id];
    expect(stair).toBeDefined();
    expect(copy).not.toBe(stairId);
    const srcType = p.model.stairTypes[p.model.stairs[stairId]?.typeId ?? ''];
    const type = t.model.stairTypes[stair?.typeId ?? ''];
    expect(type?.name).toBe(srcType?.name);
    const matName = (m: typeof t.model, id: Id | null) => (id ? m.materials[id]?.name : null);
    const parts = (m: typeof t.model, ty: typeof type) =>
      ty?.assembly?.parts.map((x) => [x.kind, matName(m, x.materialId)]);
    expect(parts(t.model, type)).toEqual(parts(p.model, srcType));
    expect(
      Object.values(t.model.railings).filter((r) => r.segments.some((s) => s.kind === 'stair')),
    ).toHaveLength(1);
    expect(errors(t.model)).toEqual([]);
  });

  it('kopie mezi projekty 3: jedno vložení = jeden krok Zpět', () => {
    const { p, stairId } = stairProject();
    const t = project(2);
    const before = t.model;
    t.run('clipboard.paste', { package: pack(p, { ids: [stairId] }), storeyId: t.storeyId });
    expect(t.editor.undo()).toBe(true);
    expect(t.model).toBe(before);
  });

  it('kopie mezi projekty 3: stěna s okny – okna jdou se stěnami, typ okna se přidá, stěny se napojí', () => {
    const p = project(1);
    const walls = roomWalls(p);
    p.run('window.place', { wallId: walls[0], template: 'okno-2k', offset: 1000 });
    p.run('window.place', { wallId: walls[2], template: 'okno-1k', offset: 1500 });
    const t = project(2);
    const made = t.run('clipboard.paste', { package: pack(p, { wallIds: walls }), storeyId: t.storeyId });
    const ws = made.filter((id) => t.model.elements[id]?.category === 'wall');
    expect(ws).toHaveLength(4);
    const openings = Object.values(t.model.openings);
    expect(openings).toHaveLength(2);
    expect(openings.every((o) => ws.includes(o.hostId))).toBe(true);
    expect(
      Object.values(t.model.windowTypes)
        .map((w) => w.name)
        .sort(),
    ).toEqual(
      Object.values(p.model.windowTypes)
        .map((w) => w.name)
        .sort(),
    );
    expect(Object.keys(t.model.relations)).toHaveLength(Object.keys(p.model.relations).length);
    expect(errors(t.model)).toEqual([]);
  });

  it('kopie mezi projekty 3: místnost s povrchy – typy povrchů a přepis stěny míří na kopie', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const [roomId] = p.run('room.create', { storeyId: p.storeyId, point: vec(2000, 1500) });
    const tile = p.byName('coveringTypes', 'Obklad 300×600 bílý');
    p.run('covering.assign', { roomId, place: 'walls', typeId: tile, wallId: walls[1], side: 'ref' });
    p.run('covering.assign', {
      roomId,
      place: 'floor',
      typeId: p.byName('coveringTypes', 'Dlažba 600×600 šedá'),
    });
    const t = project(2);
    const made = t.run('clipboard.paste', {
      package: pack(p, { ids: [...walls, roomId] }),
      storeyId: t.storeyId,
      point: vec(10000, 0),
    });
    const room = Object.values(t.model.rooms)[0];
    const keys = Object.keys(room?.coverings?.wallOverrides ?? {});
    expect(keys).toHaveLength(1);
    expect(made).toContain(keys[0]?.split(':')[0]);
    expect(t.model.coveringTypes[room?.coverings?.floor ?? '']?.name).toBe('Dlažba 600×600 šedá');
    expect(errors(t.model)).toEqual([]);
  });

  it('zkušební stavby 1-6: místnost vložená z balíčku se čísluje podle cílového podlaží, od prvního volného čísla', () => {
    const p = project(1);
    roomWalls(p);
    const [room] = p.run('room.create', { storeyId: p.storeyId, point: vec(2000, 1500) });
    const pkg = pack(p, { roomIds: [room as Id] });
    const t = project(2);
    const [upper] = t.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const numberOn = (storeyId: Id) => {
      const made = t.run('clipboard.paste', { package: pkg, storeyId });
      return made.map((id) => t.model.rooms[id]?.number).filter(Boolean);
    };
    expect(numberOn(upper as Id)).toEqual(['2.01']);
    expect(numberOn(t.storeyId)).toEqual(['1.01']);
  });

  it('kopie mezi projekty 3: okno bez stěny se odmítne srozumitelnou hláškou', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const [opening] = p.run('window.place', { wallId: walls[0], template: 'okno-2k', offset: 1000 });
    expect(() => p.query('clipboard.pack', { ids: [opening] })).toThrow(/jen se stěnou – vyber i stěnu/);
  });

  it('kopie mezi projekty 3: vložení do projektu se stejnými id (kopie souboru) dá nová id', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const pkg = pack(p, { wallIds: walls });
    const made = p.run('clipboard.paste', { package: pkg, storeyId: p.storeyId, point: vec(8000, 0) });
    expect(made.filter((id) => walls.includes(id))).toEqual([]);
    expect(Object.values(p.model.elements).filter((e) => e.category === 'wall')).toHaveLength(8);
    expect(Object.keys(p.model.wallTypes)).toHaveLength(Object.keys(project(1).model.wallTypes).length);
    expect(errors(p.model)).toEqual([]);
  });
});
