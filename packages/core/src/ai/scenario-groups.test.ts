// AI scénář skupin prvků (pravidla-interakce: Skupiny prvků [R, 2026-11-29]): vazba krovu ze stěny a trámů
// se seskupí s názvem, zkopíruje 6× propojeně, úprava jedné instance se přenese do všech, odpojení,
// samostatná kopie – jen JSON voláními nástrojů, stejný výsledek jako myší.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface GroupRow {
  id: string;
  name: string;
  typeId: string;
  storeyId: string;
  linked: boolean;
  instanceIds: string[];
  placement: { x: number; y: number };
  memberIds: string[];
  members: Record<string, string[]>;
  elementCount: number;
}
interface BeamRow {
  id: string;
  end: { x: number; y: number; z: number };
}

function setup() {
  const c = start();
  const [wall] = c.ai.call<string[]>('wall.create', {
    storeyId: c.storeyId,
    typeId: c.typeId,
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 0, y: 6000 } },
  });
  const beam = (y: number, z: number) =>
    must(
      c.ai.call<string[]>('beam.create', {
        storeyId: c.storeyId,
        role: 'rafter',
        start: { x: 0, y, z: 3000 },
        end: { x: 0, y: 3000, z },
      })[0],
    );
  const r1 = beam(0, 5000);
  const r2 = beam(6000, 5000);
  const groups = () => c.ai.call<GroupRow[]>('group.list');
  return { ...c, wall: must(wall), r1, r2, groups };
}

describe('AI scénář: skupiny prvků', () => {
  it('skupiny 2, 4, 5: seskupit vazbu, kopie 6× propojeně, změna jedné se projeví ve všech', () => {
    const c = setup();
    const [g] = c.ai.call<string[]>('group.create', {
      memberIds: [c.wall, c.r1, c.r2],
      name: 'Plná vazba V1',
    });
    expect(c.ai.call('group.of', { id: c.r1 })).toMatchObject({ groupId: g, topGroupId: g, kind: 'beam' });
    const copies = c.ai.call<string[]>('group.copy', { groupId: g, vector: { x: 1000, y: 0 }, count: 6 });
    expect(copies).toHaveLength(6);
    const all = c.groups();
    expect(all).toHaveLength(7);
    expect(all.every((x) => x.linked && x.name === 'Plná vazba V1' && x.elementCount === 3)).toBe(true);
    // Úprava v páté kopii: krokev se zvedne (vrchol 5500).
    const fifth = must(all.find((x) => x.id === copies[4]));
    const rafter = must(fifth.members['beam']?.[0]);
    c.ai.call('beam.update', { beamIds: [rafter], end: { x: 5000, y: 3000, z: 5500 } });
    const tops = c.ai.call<BeamRow[]>('beam.list').map((b) => b.end.z);
    expect(tops.filter((z) => z === 5500)).toHaveLength(7);
  });

  it('skupiny 5: Odpojit a samostatná kopie – změna se nepřenese, název s pořadovým číslem', () => {
    const c = setup();
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [c.wall, c.r1, c.r2], name: 'V1' });
    const [solo] = c.ai.call<string[]>('group.copy', {
      groupId: g,
      vector: { x: 1000, y: 0 },
      linked: false,
    });
    const [linked] = c.ai.call<string[]>('group.copy', { groupId: g, vector: { x: 2000, y: 0 } });
    c.ai.call('group.detach', { groupId: linked });
    const names = c.groups().map((x) => x.name);
    expect(names).toEqual(['V1', 'V1-2', 'V1-3']);
    expect(c.groups().every((x) => !x.linked)).toBe(true);
    c.ai.call('group.rename', { groupId: solo, name: 'Vazba u štítu' });
    expect(c.groups().map((x) => x.name)).toContain('Vazba u štítu');
  });

  it('skupiny 2, 6: upravit členy, zrušit skupinu (prvky zůstanou), smazat skupinu', () => {
    const c = setup();
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [c.wall, c.r1], name: 'V1' });
    c.ai.call('group.setMembers', { groupId: g, add: [c.r2], remove: [c.wall] });
    expect(must(c.groups()[0]).memberIds).toEqual([c.r1, c.r2]);
    c.ai.call('group.ungroup', { groupIds: [g] });
    expect(c.groups()).toHaveLength(0);
    const [g2] = c.ai.call<string[]>('group.create', { memberIds: [c.r1, c.r2] });
    expect(must(c.groups()[0]).name).toBe('Skupina 1');
    c.ai.call('group.delete', { groupIds: [g2] });
    expect(c.ai.call<BeamRow[]>('beam.list')).toHaveLength(0);
  });

  it('skupiny 4, 5 (fáze B): Pole výběru se skupinou dá propojené instance, otočení stěnové skupiny', () => {
    const c = setup();
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [c.wall, c.r1, c.r2], name: 'V1' });
    c.ai.call('selection.copyArray', {
      wallIds: [c.wall],
      beamIds: [c.r1, c.r2],
      vector: { x: 1000, y: 0 },
      count: 3,
    });
    expect(c.groups().filter((x) => x.name === 'V1' && x.linked)).toHaveLength(4);
    c.ai.call('selection.copy', {
      wallIds: [c.wall],
      beamIds: [c.r1, c.r2],
      vector: { x: 0, y: 9000 },
      groups: 'independent',
    });
    expect(c.groups().map((x) => x.name)).toContain('V1-2');
    const [w2] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 20000, y: 0 }, end: { x: 24000, y: 0 } },
    });
    const [gw] = c.ai.call<string[]>('group.create', { memberIds: [w2], name: 'Stěna' });
    const [rot] = c.ai.call<string[]>('group.transform', {
      groupIds: [gw],
      rotate: { center: { x: 20000, y: 0 }, angleDeg: 90 },
      copy: true,
    });
    const row = must(c.groups().find((x) => x.id === rot));
    expect(row.linked).toBe(true);
    expect(must(g)).toBeTruthy();
  });

  it('rozbor 13: vazbu krovu (stěna + krokve) otočí AI o 90° kopií přes selection.transform – propojená instance', () => {
    const c = setup();
    c.ai.call('group.create', { memberIds: [c.wall, c.r1, c.r2], name: 'V1' });
    const made = c.ai.call<string[]>('selection.transform', {
      wallIds: [c.wall],
      beamIds: [c.r1, c.r2],
      rotate: { center: { x: 0, y: 0 }, angleDeg: 90 },
      copy: true,
      groups: 'linked',
    });
    expect(made).toHaveLength(3);
    const v1 = c.groups().filter((x) => x.name === 'V1');
    expect(v1).toHaveLength(2);
    expect(v1.every((x) => x.linked)).toBe(true);
    const beams = c.ai.call<BeamRow[]>('beam.list').filter((b) => made.includes(b.id));
    expect(beams.map((b) => Math.round(b.end.x)).sort()).toEqual([-3000, -3000]);
  });

  it('rozbor chyby 1, 6: AI změní okno ve stěně skupiny – změna je ve všech instancích; duplicitní název odmítne', () => {
    const c = setup();
    const [op] = c.ai.call<string[]>('opening.create', { wallId: c.wall, offset: 1000, width: 900 });
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [c.wall], name: 'Okno' });
    c.ai.call('group.copy', { groupId: g, vector: { x: 5000, y: 0 }, count: 2 });
    c.ai.call('opening.update', { openingIds: [op], width: 1500 });
    const ops = c.ai.call<{ width: number }[]>('opening.list');
    expect(ops.map((o) => o.width)).toEqual([1500, 1500, 1500]);
    expect(() => c.ai.call('group.create', { memberIds: [c.r1], name: 'Okno' })).toThrow();
  });

  it('rozbor 8, 12, 14, 16, 17: AI vyloučí krokev z instance, posune počátek, zamění typ, kopíruje na podlaží, výkaz', () => {
    const c = setup();
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [c.wall, c.r1, c.r2], name: 'V1' });
    const [g2] = c.ai.call<string[]>('group.copy', { groupId: g, vector: { x: 5000, y: 0 } });
    const row = () => must(c.groups().find((x) => x.id === g2)) as GroupRow & { excluded: string[] };
    const rafter = must(row().members['beam']?.[0]);
    c.ai.call('group.exclude', { groupId: g2, memberIds: [rafter] });
    expect(row().excluded).toEqual([rafter]);
    c.ai.call('group.setOrigin', { groupId: g, point: { x: 0, y: 0 } });
    expect(must(c.groups().find((x) => x.id === g)).placement).toMatchObject({ x: 0, y: 0 });
    const [w2] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 0, y: 20000 }, end: { x: 2000, y: 20000 } },
    });
    const [, tb] = c.ai.call<string[]>('group.create', { memberIds: [w2], name: 'B' });
    c.ai.call('group.setType', { groupId: g2, typeId: tb });
    expect(row().name).toBe('B');
    const [s2] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [g3] = c.ai.call<string[]>('group.copyToStoreys', { groupId: g, storeyIds: [s2] });
    expect(must(c.groups().find((x) => x.id === g3)).storeyId).toBe(s2);
    const [sid] = c.ai.call<string[]>('schedule.create', { name: 'Skupiny', source: 'groups' });
    expect(sid).toBeTruthy();
  });
  it('revize 08-1: AI seskupí schodiště, propojená kopie sleduje úpravu, smazání skupiny smaže i zábradlí a otvor', () => {
    const c = setup();
    const [s2] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const slabTypeId = must(c.ai.call<{ id: string }[]>('slabType.list')[0]).id;
    const rect = { a: { x: 0, y: 8000 }, b: { x: 16000, y: 12000 } };
    c.ai.call('slab.create', { storeyId: s2, typeId: slabTypeId, rect, topOffset: 0 });
    const preset = { storeyId: c.storeyId, shape: 'straight', origin: { x: 900, y: 9000 }, width: 1000 };
    const [stair] = c.ai.call<string[]>('stair.createPreset', { ...preset, railings: 'left' });
    const [g] = c.ai.call<string[]>('group.create', { memberIds: [stair], name: 'Schodiště' });
    expect(must(c.groups().find((x) => x.id === g)).members).toEqual({ stair: [stair] });
    const [g2] = c.ai.call<string[]>('group.copy', { groupId: g, vector: { x: 7000, y: 0 } });
    c.ai.call('stair.update', { stairId: stair, width: 1200 });
    const stairs = () => c.ai.call<{ id: string; width: number }[]>('stair.list');
    expect(stairs().map((s) => s.width)).toEqual([1200, 1200]);
    expect(c.ai.call<unknown[]>('railing.list')).toHaveLength(2);
    c.ai.call('group.delete', { groupIds: [g2] });
    expect(stairs().map((s) => s.id)).toEqual([stair]);
    expect(c.ai.call<unknown[]>('railing.list')).toHaveLength(1);
    expect(c.ai.call<{ ok: boolean; issues: unknown[] }>('model.integrity')).toMatchObject({
      ok: true,
      issues: [],
    });
  });
});
