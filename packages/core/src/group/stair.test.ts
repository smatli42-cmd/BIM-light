// Schodiště ve skupině (revize 08-1): mazání, přenos změn do propojených instancí, kopie na podlaží
// a vytvoření skupiny znají schodiště, jeho zábradlí a otvor ve stropě.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';
import { leafMembers } from './members.ts';

/** 1.NP až 3.NP, stropy nad 1.NP a 2.NP (20 × 6 m) a rovné schodiště se zábradlím vlevo v 1.NP. */
function setup() {
  const f = fixture();
  const slabType = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const storey = (name: string, elevation: number) =>
    f.run('storey.create', { name, elevation, height: 3000 })[0] as Id;
  const second = storey('2.NP', 3000);
  const third = storey('3.NP', 6000);
  for (const storeyId of [second, third])
    f.run('slab.create', {
      storeyId,
      typeId: slabType,
      rect: { a: vec(0, 0), b: vec(20000, 6000) },
      topOffset: 0,
    });
  const [stair] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(900, 900),
    width: 1000,
    railings: 'left',
  });
  const stairs = () => Object.values(f.model.stairs);
  const railings = () => Object.values(f.model.railings);
  const holes = () => Object.values(f.model.slabOpenings).filter((o) => o.generator);
  const counts = () => [stairs().length, railings().length, holes().length];
  return { f, stair: stair as Id, second, third, stairs, railings, holes, counts };
}

describe('revize 08-1: schodiště ve skupině', () => {
  it('revize 08-1: zábradlí a otvor ve stropě patří schodišti – do skupiny jde jen schodiště', () => {
    const { f, stair, railings, holes } = setup();
    const ids = [stair, ...railings().map((r) => r.id), ...holes().map((o) => o.id)];
    const [g] = f.run('group.create', { memberIds: ids, name: 'Schodiště A' }) as Id[];
    const group = f.model.groups[g as Id];
    expect(group?.memberIds).toEqual([stair]);
    expect(group?.storeyId).toBe(f.storeyId);
    // Počátek skupiny = střed zadané čáry schodiště (dřív 0, 0 – schodiště nemělo kotevní body).
    expect(group?.placement.x).toBeGreaterThan(900);
    expect(group?.placement.y).toBe(900);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 08-1: úprava schodiště v jedné instanci – v každé další zůstane jedno schodiště, zábradlí i otvor', () => {
    const { f, stair, counts, stairs, holes } = setup();
    const [g] = f.run('group.create', { memberIds: [stair] }) as Id[];
    f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 }, count: 2 });
    expect(counts()).toEqual([3, 3, 3]);
    f.run('stair.update', { stairId: stair, width: 1200 });
    expect(counts()).toEqual([3, 3, 3]);
    expect(stairs().map((s) => s.width)).toEqual([1200, 1200, 1200]);
    // Druhá úprava: dřív přibylo v každé instanci další schodiště přes sebe.
    f.run('stair.update', { stairId: stair, width: 1100 });
    expect(counts()).toEqual([3, 3, 3]);
    expect(stairs().every((s) => Object.values(f.model.groups).some((x) => x.memberIds.includes(s.id)))).toBe(
      true,
    );
    expect(new Set(holes().map((o) => o.generator?.generatorId)).size).toBe(3);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 08-1: posun skupiny tvořené jen schodištěm změní umístění skupiny, ostatní instance stojí', () => {
    const { f, stair, stairs } = setup();
    const [g] = f.run('group.create', { memberIds: [stair] }) as Id[];
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } }) as Id[];
    const before = f.model.groups[g as Id]?.placement;
    const other = stairs().find((s) => s.id !== stair)?.points;
    f.run('selection.move', { stairIds: [stair], vector: { x: 0, y: 500 } });
    expect(f.model.groups[g as Id]?.placement).toMatchObject({ x: before?.x, y: (before?.y ?? 0) + 500 });
    expect(leafMembers(f.model, g2 as Id).map((id) => f.model.stairs[id]?.points)).toEqual([other]);
  });

  it('revize 08-1: smazání skupiny smaže schodiště, jeho zábradlí i otvor ve stropě', () => {
    const { f, stair, counts } = setup();
    const [g] = f.run('group.create', { memberIds: [stair] }) as Id[];
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } }) as Id[];
    f.run('group.delete', { groupIds: [g2] });
    expect(counts()).toEqual([1, 1, 1]);
    f.run('group.delete', { groupIds: [g] });
    expect(counts()).toEqual([0, 0, 0]);
    expect(Object.keys(f.model.groups)).toEqual([]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 08-1: kopie skupiny na podlaží – schodiště, zábradlí i otvor patří cílovému podlaží', () => {
    const { f, stair, second, third, counts } = setup();
    const [g] = f.run('group.create', { memberIds: [stair] }) as Id[];
    const [g2] = f.run('group.copyToStoreys', { groupId: g, storeyIds: [second] }) as Id[];
    expect(counts()).toEqual([2, 2, 2]);
    const copy = f.model.stairs[leafMembers(f.model, g2 as Id)[0] as Id];
    expect([copy?.storeyId, copy?.height.baseStoreyId]).toEqual([second, second]);
    expect(copy?.points).toEqual(f.model.stairs[stair]?.points);
    const rail = Object.values(f.model.railings).find((r) =>
      r.segments.some((s) => s.kind === 'stair' && s.stairId === copy?.id),
    );
    expect(rail?.storeyId).toBe(second);
    const hole = Object.values(f.model.slabOpenings).find((o) => o.generator?.generatorId === copy?.id);
    expect(hole?.storeyId).toBe(third);
    // Změna v 1.NP se přenese do instance ve 2.NP a ta zůstane na svém podlaží.
    f.run('stair.update', { stairId: stair, width: 1200 });
    expect(counts()).toEqual([2, 2, 2]);
    const again = f.model.stairs[leafMembers(f.model, g2 as Id)[0] as Id];
    expect([again?.storeyId, again?.width]).toEqual([second, 1200]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});

it('revize 2026-12-24 RD-67: kóty na schodiště kopie, které přenos nahradil, nezůstanou viset', () => {
  const { f, stair } = setup();
  const [g] = f.run('group.create', { memberIds: [stair] }) as Id[];
  const [g2 = ''] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } });
  const [copy = ''] = leafMembers(f.model, g2);
  const [free] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(12000, 900),
    width: 1000,
  });
  const ref = (ownerId: Id | undefined) => ({ outline: 'stair', ownerId, edge: 0 });
  const viewId = Object.keys(f.model.views)[0];
  f.run('dimension.create', { viewId, kind: 'linear', refs: [ref(copy), ref(free)] });
  f.run('stair.update', { stairId: stair, width: 1200 });
  expect(f.model.stairs[copy]).toBeUndefined();
  expect(checkIntegrity(f.model)).toEqual([]);
  expect(f.model.dimensions).toEqual({});
});
