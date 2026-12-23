// Kopie výběru na jiné podlaží (revize 50-1; vložení ze schránky v jiném pohledu): selection.copy se storeyId
// zkopíruje výběr všech druhů do cílového podlaží – stejná cesta jako kopie podlaží a skupiny na podlaží.
import { describe, expect, it } from 'vitest';
import { storeyContent } from '../commands/project/storey-duplicate.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import type { ElementKind } from '../rules/cross-rules.ts';
import { itemOf, itemStorey, selectionByKind, storeyItems } from '../rules/items.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { allConnections, getWall } from '../wall/queries.ts';

/** Počty podle druhu bez dílů generátorů (otvor, který schodiště vyřízne do stropu, není kopie). */
const counts = (m: Model, storeyId: Id): Partial<Record<ElementKind, number>> => {
  const out: Partial<Record<ElementKind, number>> = {};
  for (const it of storeyItems(m, storeyId))
    if (!('generator' in it.record && it.record.generator)) out[it.kind] = (out[it.kind] ?? 0) + 1;
  return out;
};

/** 1.NP: místnost ze čtyř stěn s oknem, deska s otvorem, trám, schodiště se zábradlím, kóty, kresba; prázdné 2.NP. */
function twoStoreys() {
  const f = fixture();
  const s1 = f.storeyId;
  const walls = room(f);
  const [opening] = f.run('opening.create', { wallId: walls[1], offset: 1500, width: 1000, height: 1250 });
  const typeId = Object.values(f.model.slabTypes)[0]?.id;
  const [slab] = f.run('slab.create', { storeyId: s1, typeId, rect: { a: vec(0, 0), b: vec(4000, 3000) } });
  const hole = [vec(3000, 2000), vec(3500, 2000), vec(3500, 2500), vec(3000, 2500)];
  const [slabOpening] = f.run('slabOpening.create', { storeyId: s1, outline: hole, slabIds: [slab] });
  f.run('room.create', { storeyId: s1, point: vec(2000, 1500) });
  const beam = { start: { x: 0, y: 1500, z: 2500 }, end: { x: 4000, y: 1500, z: 2500 } };
  f.run('beam.create', { storeyId: s1, role: 'purlin', ...beam });
  f.run('stair.createPreset', {
    storeyId: s1,
    shape: 'straight',
    origin: vec(6000, 500),
    width: 1000,
    railings: 'left',
  });
  f.run('dimension.create', { kind: 'length', ref: { wallId: walls[0], face: 'ref' }, viewId: f.viewId });
  const refs = [
    { wallId: walls[0], face: 'ref' },
    { wallId: walls[2], face: 'ref' },
  ];
  f.run('dimension.create', { kind: 'linear', refs, viewId: f.viewId });
  f.run('planLevelDim.create', { storeyId: s1, point: vec(1000, 1000) });
  f.run('draft.create', { storeyId: s1, shape: { kind: 'line', a: vec(500, 500), b: vec(2500, 500) } });
  const [s2] = f.run('storey.insert', { storeyId: s1, where: 'above' });
  return {
    f,
    s1,
    s2: s2 as Id,
    walls,
    slab: slab as Id,
    opening: opening as Id,
    slabOpening: slabOpening as Id,
  };
}

const all = (f: Fixture, storeyId: Id) => selectionByKind(f.model, storeyContent(f.model, storeyId));
const storeyOf = (m: Model, id: Id) => {
  const it = itemOf(m, id);
  return it && itemStorey(m, it);
};

describe('revize 50-1: selection.copy se storeyId vloží výběr do cílového podlaží', () => {
  it('revize 50-1: výběr všech druhů se zkopíruje do cílového podlaží, originály zůstanou, model je celistvý', () => {
    const { f, s1, s2 } = twoStoreys();
    const before = counts(f.model, s1);
    const created = f.run('selection.copy', { ...all(f, s1), vector: { x: 500, y: 0 }, storeyId: s2 });
    expect(counts(f.model, s2)).toEqual(before);
    expect(counts(f.model, s1)).toEqual(before);
    expect(created.map((id) => storeyOf(f.model, id))).toEqual(created.map(() => s2));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 50-1: kopie leží o vektor vedle originálu a výšky se převážou na cílové podlaží (základ 12)', () => {
    const { f, s1, s2, walls } = twoStoreys();
    const created = f.run('selection.copy', { ...all(f, s1), vector: { x: 500, y: 250 }, storeyId: s2 });
    const copies = created.filter((id) => f.model.elements[id]?.category === 'wall').map((id) => f.wall(id));
    expect(copies).toHaveLength(4);
    for (const c of copies) expect(c.height.baseStoreyId).toBe(s2);
    const src = f.wall(walls[0]);
    const twin = copies.find((c) => c.path.start.x === src.path.start.x + 500);
    expect(twin?.path.start).toEqual({ x: src.path.start.x + 500, y: src.path.start.y + 250 });
    const h = resolveHeight(f.model, (twin as typeof src).height);
    const h0 = resolveHeight(f.model, src.height);
    expect(h.bottom - h0.bottom).toBe(f.model.storeys[s2]!.elevation - f.model.storeys[s1]!.elevation);
    const stair = Object.values(f.model.stairs).find((s) => s.storeyId === s2);
    expect(stair?.height.baseStoreyId).toBe(s2);
  });

  it('revize 50-1: vložení na stejné místo (nulový vektor) na jiné podlaží jde', () => {
    const { f, s1, s2 } = twoStoreys();
    const r = f.editor.execute('selection.copy', { ...all(f, s1), vector: { x: 0, y: 0 }, storeyId: s2 });
    expect(r.ok).toBe(true);
    expect(counts(f.model, s2)).toEqual(counts(f.model, s1));
  });

  it('revize 50-1: kótovací čára kopie zůstane ve stejné poloze vůči stěně (i u svislé stěny)', () => {
    const { f, s1, s2 } = twoStoreys();
    const offsets = (id: Id) =>
      Object.values(f.model.dimensions)
        .filter((d) => d.storeyId === id)
        .map((d) => [d.kind, 'offset' in d ? d.offset : null]);
    f.run('selection.copy', { ...all(f, s1), vector: { x: 500, y: 0 }, storeyId: s2 });
    expect(offsets(s2)).toEqual(offsets(s1));
  });

  it('revize 50-1: jeden krok Zpět vrátí model přesně do stavu před vložením', () => {
    const { f, s1, s2 } = twoStoreys();
    const before = f.model;
    f.run('selection.copy', { ...all(f, s1), vector: { x: 500, y: 0 }, storeyId: s2 });
    expect(f.editor.undo()).toBe(true);
    expect(f.model).toEqual(before);
  });

  it('revize 50-1: vršek stěny k desce, která se nekopíruje, je v kopii pevná výška; k desce z výběru jde za kopií desky', () => {
    const { f, s2, walls, slab } = twoStoreys();
    const typeId = Object.values(f.model.slabTypes)[0]?.id;
    const rect = { a: vec(0, 0), b: vec(4000, 3000) };
    const [ceiling] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 2800 });
    f.run('wall.attachTop', { wallIds: [walls[0]], slabId: ceiling });
    const tall = resolveHeight(f.model, f.wall(walls[0]).height);
    const [alone] = f.run('selection.copy', { wallIds: [walls[0]], vector: { x: 9000, y: 0 }, storeyId: s2 });
    expect(f.wall(alone as Id).height.top).toEqual({ kind: 'height', value: tall.top - tall.bottom });
    const made = f.run('selection.copy', {
      wallIds: [walls[0]],
      slabIds: [ceiling, slab],
      vector: { x: 20000, y: 0 },
      storeyId: s2,
    });
    const wall = made.map((id) => f.model.elements[id]).find((e) => e?.category === 'wall');
    const top = wall?.category === 'wall' ? wall.height.top : null;
    expect(top?.kind === 'slab' && made.includes(top.slabId)).toBe(true);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 50-1: vršek „podlaží + N“, které nad cílem není, se převede na pevnou výšku (příkaz neselže)', () => {
    const { f, s1, s2 } = twoStoreys();
    const top = { kind: 'storey', storeys: 2, offset: 0 };
    const id = f.line(vec(8000, 0), vec(8000, 3000), { height: { baseStoreyId: s1, baseOffset: 0, top } });
    const tall = resolveHeight(f.model, f.wall(id).height);
    const [c] = f.run('selection.copy', { wallIds: [id], vector: { x: 500, y: 0 }, storeyId: s2 });
    expect(f.wall(c as Id).height).toEqual({
      baseStoreyId: s2,
      baseOffset: 0,
      top: { kind: 'height', value: tall.top - tall.bottom },
    });
  });

  it('revize 50-1: kopie stěny se v cílovém podlaží napojí na volný konec tamní stěny a místnost dostane číslo podlaží', () => {
    const { f, s1, s2, walls } = twoStoreys();
    const typeId = f.type('Zdivo 300');
    const path = { kind: 'line', start: vec(-3000, -2000), end: vec(0, -2000) };
    const [upper] = f.run('wall.create', { storeyId: s2, typeId, path });
    const lone = f.line(vec(0, -2000), vec(0, -5000));
    const sel = { wallIds: [...walls, lone], roomIds: Object.keys(f.model.rooms) };
    const created = f.run('selection.copy', { ...sel, vector: { x: 0, y: 0 }, storeyId: s2 });
    const links = allConnections(f.model).filter(
      (r) => r.relating.wallId === upper || r.related.wallId === upper,
    );
    expect(links).toHaveLength(1);
    const other = links[0]!.relating.wallId === upper ? links[0]!.related.wallId : links[0]!.relating.wallId;
    expect(created).toContain(other);
    expect(getWall(f.model, other).storeyId).toBe(s2);
    const copy = Object.values(f.model.rooms).find((r) => r.storeyId === s2);
    expect(copy?.number).toBe('2.01');
    expect(Object.values(f.model.rooms).filter((r) => r.storeyId === s1)).toHaveLength(1);
  });

  it('revize 50-1: celá skupina se vloží jako nová instance na cílovém podlaží', () => {
    const { f, s2, walls } = twoStoreys();
    const [group] = f.run('group.create', { memberIds: walls, name: 'Jádro' });
    f.run('selection.copy', { wallIds: walls, vector: { x: 500, y: 0 }, storeyId: s2 });
    const copies = Object.values(f.model.groups).filter((g) => g.id !== group);
    expect(copies).toHaveLength(1);
    expect(copies[0]?.storeyId).toBe(s2);
    expect(copies[0]?.typeId).toBe(f.model.groups[group as Id]?.typeId);
    expect(copies[0]?.memberIds.map((id) => storeyOf(f.model, id))).toEqual(walls.map(() => s2));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 50-1: storeyId stejného podlaží nic nemění – kopie jako dřív', () => {
    const a = twoStoreys();
    const b = twoStoreys();
    a.f.run('selection.copy', { wallIds: a.walls, vector: { x: 9000, y: 0 } });
    b.f.run('selection.copy', { wallIds: b.walls, vector: { x: 9000, y: 0 }, storeyId: b.s1 });
    expect(b.f.model).toEqual(a.f.model);
  });
});

describe('revize 50-1: prvek bez hostitele se na jiné podlaží nevloží – příkaz se odmítne celý', () => {
  const rejected = (f: Fixture, params: Record<string, unknown>, text: RegExp) => {
    const before = f.model;
    const r = f.editor.execute('selection.copy', { vector: { x: 500, y: 0 }, ...params });
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.error.message).toMatch(text);
    expect(f.model).toBe(before);
  };

  it('revize 50-1: okno bez své stěny (i s jinými prvky ve výběru – nic napůl)', () => {
    const { f, s2, opening, slab } = twoStoreys();
    rejected(f, { openingIds: [opening], storeyId: s2 }, /Otvor .*jen se stěnou/);
    rejected(f, { openingIds: [opening], slabIds: [slab], storeyId: s2 }, /Otvor .*jen se stěnou/);
  });

  it('revize 50-1: otvor v desce bez desky', () => {
    const { f, s2, slabOpening } = twoStoreys();
    rejected(f, { slabOpeningIds: [slabOpening], storeyId: s2 }, /Otvor v desce .*jen s deskou/);
  });

  it('revize 50-1: elektro prvek na stěně bez stěny', () => {
    const { f, s2, walls } = twoStoreys();
    const typeId = Object.keys(f.model.electroTypes)[0];
    const [el] = f.run('electro.create', { typeId, wallId: walls[0], offset: 1000, side: 'ref' });
    rejected(f, { electroIds: [el], storeyId: s2 }, /Elektro prvek .*jen se stěnou/);
    const ok = f.editor.execute('selection.copy', {
      electroIds: [el],
      wallIds: [walls[0]],
      vector: { x: 500, y: 0 },
      storeyId: s2,
    });
    expect(ok.ok).toBe(true);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 50-1: zábradlí na schodišti nebo na hraně desky bez hostitele', () => {
    const { f, s1, s2, slab } = twoStoreys();
    const onStair = Object.values(f.model.railings).find((r) => r.segments.some((s) => s.kind === 'stair'));
    rejected(f, { railingIds: [onStair?.id], storeyId: s2 }, /Zábradlí .*jen se schodištěm/);
    const edge = { kind: 'slab-edge', slabId: slab, from: 0, to: 1 };
    const [rail] = f.run('railing.create', { storeyId: s1, segments: [edge] });
    rejected(f, { railingIds: [rail], storeyId: s2 }, /Zábradlí .*jen s deskou/);
  });

  it('revize 50-1: neznámé cílové podlaží', () => {
    const { f, walls } = twoStoreys();
    rejected(f, { wallIds: walls, storeyId: 'neni' }, /Podlaží neni neexistuje/);
  });
});
