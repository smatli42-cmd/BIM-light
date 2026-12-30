// Kopie podlaží kopíruje vše, co podlaží patří a co služba kopie umí (revize 06-5): seznam bere z registru
// druhů (rules/items.ts, `storeyItems`) – ze stejné funkce jako „je podlaží prázdné?“ (revize 06-1).
import { describe, expect, it } from 'vitest';
import { electroTypeId } from '../../electro/library.ts';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import type { Model } from '../../model/types.ts';
import { storeyUse } from '../../model/storey-use.ts';
import { parapetRoof } from '../../parapet/recipe.ts';
import { rulesFor, type ElementKind } from '../../rules/cross-rules.ts';
import { storeyItems } from '../../rules/items.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { MOVERS } from '../../transform/registry.ts';

/** Počty podle druhu; bez dílů generátorů (otvor, který schodiště zdola vyřízne do kopie stropu, není kopie). */
const counts = (m: Model, storeyId: Id): Partial<Record<ElementKind, number>> => {
  const out: Partial<Record<ElementKind, number>> = {};
  for (const it of storeyItems(m, storeyId))
    if (!('generator' in it.record && it.record.generator)) out[it.kind] = (out[it.kind] ?? 0) + 1;
  return out;
};

/** Podlaží se stěnami, oknem, deskou, otvorem v desce, místností, elektrem, kótami, 2D kresbou, schodištěm a zábradlím. */
function fullStorey(f: Fixture) {
  const storeyId = f.storeyId;
  f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(9000, 6000) });
  const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!.id;
  f.run('opening.create', { wallId: wall, offset: 1500, width: 1000, height: 1250, sill: 900 });
  const typeId = Object.values(f.model.slabTypes)[0]?.id;
  const [slab] = f.run('slab.create', { storeyId, typeId, rect: { a: vec(0, 0), b: vec(9000, 6000) } });
  const outline = [vec(7000, 4000), vec(8000, 4000), vec(8000, 5000), vec(7000, 5000)];
  f.run('slabOpening.create', { storeyId, outline, slabIds: [slab] });
  f.run('room.create', { storeyId, point: vec(4500, 3000) });
  f.run('electro.create', { typeId: electroTypeId('lamp'), storeyId, point: vec(4500, 3000) });
  f.run('dimension.create', { kind: 'length', ref: { wallId: wall, face: 'ref' }, viewId: f.viewId });
  f.run('planLevelDim.create', { storeyId, point: vec(2000, 2000) });
  f.run('draft.create', { storeyId, shape: { kind: 'line', a: vec(500, 500), b: vec(2500, 500) } });
  const [stair] = f.run('stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: vec(1200, 1500),
    width: 1000,
    railings: 'left',
  });
  const free = { kind: 'free', points: [vec(6000, 1000), vec(8000, 1000)] };
  const [rail] = f.run('railing.create', { storeyId, segments: [free] });
  return { stair: stair as Id, rail: rail as Id };
}

describe('revize 06-5: kopie podlaží kopíruje vše, co podlaží patří', () => {
  it('revize 06-5 / dočasné kóty dalších prvků 1: vpusti patří podlaží své desky i po druhé kopii', () => {
    const f = fixture();
    parapetRoof(f);
    const storeyId = Object.values(f.model.drains)[0]!.storeyId;
    const [first] = f.run('storey.duplicate', { storeyId });
    const [second] = f.run('storey.duplicate', { storeyId });
    for (const id of [storeyId, first, second]) {
      const drains = Object.values(f.model.drains).filter((d) => d.storeyId === id);
      expect(drains).toHaveLength(2);
      for (const d of drains) expect(f.model.elements[d.hostId]).toMatchObject({ storeyId: id });
    }
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 06-5: storey.duplicate zkopíruje i schodiště a zábradlí (na schodišti i volné)', () => {
    const f = fixture();
    const { stair } = fullStorey(f);
    const [copyId] = f.run('storey.duplicate', { storeyId: f.storeyId });
    const m = f.model;
    const stairs = Object.values(m.stairs).filter((s) => s.storeyId === copyId);
    expect(stairs).toHaveLength(1);
    expect(stairs[0]?.id).not.toBe(stair);
    expect(stairs[0]?.height.baseStoreyId).toBe(copyId);
    expect(stairs[0]?.points).toEqual(m.stairs[stair]?.points.map((p) => ({ x: p.x, y: p.y })));
    const rails = Object.values(m.railings).filter((r) => r.storeyId === copyId);
    expect(rails).toHaveLength(2);
    // Zábradlí na schodišti vede po kopii schodiště, volné leží na stejném místě v půdorysu.
    const onStair = rails.find((r) => r.segments.some((s) => s.kind === 'stair'));
    expect(onStair?.segments.every((s) => s.kind !== 'stair' || s.stairId === stairs[0]?.id)).toBe(true);
    const free = rails.find((r) => r.segments.every((s) => s.kind === 'free'));
    const pts = free?.segments.flatMap((s) => (s.kind === 'free' ? s.points : []));
    expect(pts?.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
      [6000, 1000],
      [8000, 1000],
    ]);
    expect(checkIntegrity(m).map((i) => i.message)).toEqual([]);
  });

  it('revize 06-5, 06-1: kopie má od každého druhu, který služba kopie umí, stejně kusů jako originál', () => {
    const f = fixture();
    fullStorey(f);
    const before = counts(f.model, f.storeyId);
    const [copyId] = f.run('storey.duplicate', { storeyId: f.storeyId });
    const after = counts(f.model, copyId as Id);
    const copyable = (k: ElementKind) => !!MOVERS.find((mv) => mv.key === rulesFor(k).selectionKey)?.copy;
    const kinds = Object.keys(before) as ElementKind[];
    for (const k of ['wall', 'slab', 'stair', 'railing', 'opening', 'slabOpening', 'room', 'electro'])
      expect(kinds, k).toContain(k);
    for (const k of ['dimension', 'planLevelDim', 'draft']) expect(kinds, k).toContain(k);
    for (const k of kinds) expect(after[k] ?? 0, k).toBe(copyable(k) ? before[k] : 0);
    expect(counts(f.model, f.storeyId)).toEqual(before);
    // Schodiště originálu vede na kopii podlaží: v kopii stropu mu vznikl otvor (generátor ho hlídá).
    const holes = Object.values(f.model.slabOpenings).filter((o) => o.storeyId === copyId && o.generator);
    expect(holes).toHaveLength(1);
    // Stejný seznam jako „je podlaží prázdné?“: počet = co na kopii leží + stěny a schodiště originálu,
    // které k ní sahají vrškem (vazba výšky „podlaží nad“).
    const use = storeyUse(f.model, copyId as Id);
    const reaching = (before.wall ?? 0) + (before.stair ?? 0);
    expect(use.elements + use.dimensions).toBe(storeyItems(f.model, copyId as Id).length + reaching);
    expect(checkIntegrity(f.model).map((i) => i.message)).toEqual([]);
  });

  it('revize 06-5: withElements = false založí jen prázdné podlaží', () => {
    const f = fixture();
    fullStorey(f);
    const [copyId] = f.run('storey.duplicate', { storeyId: f.storeyId, withElements: false });
    expect(storeyItems(f.model, copyId as Id)).toEqual([]);
  });

  it('revize 50-1 (cestou): kopie podlaží nechá kótovací čáru kopie kóty ve stejné poloze vůči stěně (i svislé)', () => {
    const f = fixture();
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(9000, 6000),
    });
    const walls = Object.values(f.model.elements).filter((e) => e.category === 'wall');
    for (const w of walls)
      f.run('dimension.create', { kind: 'length', ref: { wallId: w.id, face: 'ref' }, viewId: f.viewId });
    const refs = [walls[0], walls[2]].map((w) => ({ wallId: w?.id, face: 'ref' }));
    f.run('dimension.create', { kind: 'linear', refs, viewId: f.viewId });
    const offsets = (storeyId: Id) =>
      Object.values(f.model.dimensions)
        .filter((d) => d.storeyId === storeyId)
        .map((d) => ('offset' in d ? d.offset : null));
    const [copyId] = f.run('storey.duplicate', { storeyId: f.storeyId });
    expect(offsets(copyId as Id)).toEqual(offsets(f.storeyId));
  });
});

describe('fronta K7-3: kopie místnosti dostane číslo svého podlaží', () => {
  it('fronta K7-3: z „1.01“ a „1.02“ vznikne v novém podlaží „2.01“ a „2.02“', () => {
    const f = fixture();
    const storeyId = f.storeyId;
    f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(9000, 6000) });
    f.line(vec(4500, 0), vec(4500, 6000));
    f.run('room.create', { storeyId, point: vec(2000, 3000) });
    f.run('room.create', { storeyId, point: vec(7000, 3000) });
    const [copy] = f.run('storey.duplicate', { storeyId });
    const numbers = (id: string) =>
      Object.values(f.model.rooms)
        .filter((r) => r.storeyId === id)
        .map((r) => r.number);
    expect(numbers(storeyId)).toEqual(['1.01', '1.02']);
    expect(numbers(copy!)).toEqual(['2.01', '2.02']);
  });

  it('zkušební stavby 10-1: čísla podle bytů „1A.01“ mají v kopii i po vložení „2A.01“, ne pořadí', () => {
    const f = fixture();
    const storeyId = f.storeyId;
    f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(9000, 6000) });
    f.line(vec(4500, 0), vec(4500, 6000));
    f.run('room.create', { storeyId, point: vec(2000, 3000), number: '1A.01' });
    f.run('room.create', { storeyId, point: vec(7000, 3000), number: '101' });
    const [copy] = f.run('storey.duplicate', { storeyId });
    const numbers = (id: string) =>
      Object.values(f.model.rooms)
        .filter((r) => r.storeyId === id)
        .map((r) => r.number);
    expect(numbers(copy!)).toEqual(['2A.01', '201']);
    const [empty] = f.run('storey.insert', { storeyId: copy!, where: 'above' });
    const roomIds = Object.values(f.model.rooms).flatMap((r) => (r.storeyId === storeyId ? [r.id] : []));
    f.run('selection.copy', { roomIds, vector: { x: 0, y: 0, z: 0 }, storeyId: empty! });
    expect(numbers(empty!)).toEqual(['3A.01', '301']);
  });
});
