// Revize 2026-12-24 (RD-32, RD-34 až RD-36) nad ukázkovým domem: smazání střechy, duplikace podlaží, kopie
// skupiny s vyloučeným prvkem a otočená kopie místnosti nenechají odkaz do prázdna ani na originál.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { isExcluded } from '../group/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { heightError } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { itemStorey, allItems } from '../rules/items.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { checkIntegrity } from './index.ts';

const house = buildSample(
  SAMPLES.find((s) => s.key === 'dum')!,
  sequentialIds(),
);
const editorOf = (m: Model) => new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
const dangling = (m: Model) => checkIntegrity(m).filter((i) => i.kind === 'dangling-ref');
const run = (e: Editor, name: string, p: object): readonly Id[] => {
  const r = e.execute(name, p);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created;
};

describe('revize 2026-12-24: mazání a kopie bez odkazů do prázdna', () => {
  it('RD-32: smazaná střecha vezme svá okna a strop na ní zůstane bez napojení', () => {
    const roofs = Object.values(house.elements).filter((e) => e.category === 'roof');
    const joined = Object.values(house.elements).filter((e) => e.category === 'slab' && e.roofJoin);
    expect(joined.length).toBeGreaterThan(0);
    const e = editorOf(house);
    run(e, 'selection.delete', { roofIds: roofs.map((r) => r.id) });
    expect(dangling(e.model)).toEqual([]);
    expect(e.model.elements[joined[0]!.id]).toBeDefined();
    expect(Object.values(e.model.slabOpenings).filter((o) => o.roofPlace)).toEqual([]);
  });

  it.each(Object.values(house.storeys).map((s) => [s.name, s.id]))(
    'RD-34: duplikát podlaží %s nedrží prvky původního podlaží',
    (_name, storeyId) => {
      const e = editorOf(house);
      const made = run(e, 'storey.duplicate', { storeyId });
      const was = new Set(
        allItems(house)
          .filter((it) => itemStorey(house, it) === storeyId)
          .map((it) => it.id),
      );
      const target = made[0];
      const refs = allItems(e.model)
        .filter((it) => made.includes(it.id) && itemStorey(e.model, it) === target)
        .flatMap((it) =>
          (JSON.stringify(it.record).match(/[0-9A-Za-z_$]{22}/g) ?? [])
            .filter((id) => was.has(id))
            .map((id) => `${it.kind} → ${id}`),
        );
      expect(refs).toEqual([]);
      const lost = Object.values(e.model.items).filter((i) => !house.items[i.id] && i.storeyId !== target);
      expect(lost).toEqual([]);
      expect(dangling(e.model)).toEqual([]);
    },
  );

  it('RD-34: schodiště přes dvě podlaží na duplikátu nemíří o podlaží výš než originál', () => {
    const f = fixture();
    for (const elevation of [3000, 6000, 9000])
      f.run('storey.create', { name: `P${elevation}`, elevation, height: 3000 });
    const [st = ''] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      topStoreys: 2,
    });
    const was = f.model.stairs[st]?.height.top;
    f.run('storey.duplicate', { storeyId: f.storeyId });
    const copy = Object.values(f.model.stairs).find((s) => s.id !== st);
    expect(copy?.height.top).toEqual(was);
  });

  it('RD-34: dvě podlaží ve stejné výšce – schodiště na duplikátu má výšku, která jde spočítat', () => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    f.run('stair.createPreset', { storeyId: up, shape: 'straight', origin: vec(0, 0) });
    f.run('storey.create', { name: 'Mezipatro', elevation: 3000, height: 3000 });
    f.run('storey.duplicate', { storeyId: up });
    const stairs = Object.values(f.model.stairs);
    expect(stairs).toHaveLength(2);
    expect(stairs.map((s) => heightError(f.model, s.height))).toEqual([null, null]);
  });

  it('RD-34: místnost až ke stropu z jiného podlaží duplikaci nezastaví, kopie drží svou výšku', () => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const walls = room(f);
    expect(walls).toHaveLength(4);
    const [r = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Hala' });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
    const [slab = ''] = f.run('slab.create', {
      storeyId: up,
      typeId,
      rect: { a: vec(0, 0), b: vec(4000, 3000) },
    });
    f.run('room.update', { roomId: r, top: { kind: 'slab', slabId: slab, offset: 0 } });
    f.run('storey.duplicate', { storeyId: f.storeyId });
    const copy = Object.values(f.model.rooms).find((x) => x.id !== r);
    expect(copy?.top.kind).toBe('height');
    expect(f.model.rooms[r]?.top).toMatchObject({ kind: 'slab', slabId: slab });
  });

  it('RD-34: zábradlí po hraně desky jiného podlaží ani šachta přes dvě podlaží duplikaci nezastaví', () => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
    const rect = { a: vec(0, 0), b: vec(6000, 5000) };
    const [low = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect });
    const [high = ''] = f.run('slab.create', { storeyId: up, typeId, rect });
    f.run('slabOpening.create', {
      storeyId: f.storeyId,
      slabIds: [low, high],
      rect: { a: vec(1000, 1000), b: vec(2000, 2000) },
    });
    f.run('railing.create', {
      storeyId: f.storeyId,
      segments: [
        { kind: 'slab-edge', slabId: low, from: 0, to: 1 },
        { kind: 'slab-edge', slabId: high, from: 1, to: 2 },
      ],
    });
    const made = f.run('storey.duplicate', { storeyId: f.storeyId });
    const shaft = made.flatMap((id) => f.model.slabOpenings[id] ?? [])[0];
    expect(shaft?.hostIds).toHaveLength(1);
    expect(made).toContain(shaft?.hostIds[0]);
    expect(made.flatMap((id) => f.model.railings[id] ?? [])[0]?.segments).toHaveLength(1);
  });

  it('RD-35: zásuvka na vyloučené stěně duplikaci podlaží nezastaví a nekopíruje se', () => {
    const f = fixture();
    const walls = room(f);
    const [g = ''] = f.run('group.create', { memberIds: walls });
    const typeId = Object.values(f.model.electroTypes)[0]?.id;
    f.run('electro.create', { typeId, wallId: walls[0], offset: 1000, storeyId: f.storeyId });
    f.run('group.exclude', { groupId: g, memberIds: [walls[0]] });
    const made = f.run('storey.duplicate', { storeyId: f.storeyId });
    expect(made.filter((id) => f.model.elements[id])).toHaveLength(3);
    expect(made.filter((id) => f.model.electroElements[id])).toEqual([]);
  });

  it.each(['group.copy', 'selection.copy'])('RD-35: %s – vyloučený prvek je vyloučený i v kopii', (name) => {
    const f = fixture();
    const walls = room(f);
    const [g = ''] = f.run('group.create', { memberIds: walls });
    f.run('group.exclude', { groupId: g, memberIds: [walls[0]] });
    f.run(
      name,
      name === 'group.copy' ? { groupId: g, vector: vec(9000, 0) } : { wallIds: walls, vector: vec(9000, 0) },
    );
    const copy = Object.values(f.model.groups).find((x) => x.id !== g)!;
    expect(copy.excluded).toHaveLength(1);
    expect(copy.memberIds).toContain(copy.excluded![0]);
    f.run('group.restore', { groupId: g });
    expect(isExcluded(f.model, walls[0])).toBe(false);
    expect(isExcluded(f.model, copy.excluded![0]!)).toBe(true);
  });

  it('RD-36: otočená kopie místnosti si nechá povrchy jednotlivých stěn', () => {
    const f = fixture();
    const walls = room(f);
    const [r = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Koupelna' });
    const zones = [{ typeId: 'cov-tiling-300x600', top: 2100 }];
    f.run('covering.setZones', { roomId: r, wallId: walls[0], side: 'ref', zones });
    const keys = Object.keys(f.model.rooms[r]!.coverings?.wallOverrides ?? {});
    expect(keys.length).toBeGreaterThan(0);
    const made = f.run('selection.transform', {
      wallIds: walls,
      roomIds: [r],
      rotate: { center: vec(9000, 0), angleDeg: 90 },
      copy: true,
    });
    const copy = made.flatMap((id) => f.model.rooms[id] ?? [])[0]!;
    const hosts = Object.keys(copy.coverings?.wallOverrides ?? {}).map((k) => k.split(':')[0]!);
    expect(hosts).toHaveLength(keys.length);
    expect(hosts.every((id) => made.includes(id))).toBe(true);
  });
});
