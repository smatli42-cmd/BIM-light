// Co se nakreslilo v režimu Upravit skupinu, bere druhy z registru (revize 04-3): dřív ruční výčet šesti částí
// modelu – schodiště se do skupiny nepřidalo, jeho otvor ve stropě ano.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { ELEMENT_KINDS, rulesFor } from '../rules/cross-rules.ts';
import { pickKeyOfKind } from '../selection/keys.ts';
import { fixture } from '../testing/fixture.ts';
import { drawnSince, UNGROUPED_KEYS } from './drawn.ts';
import { leafMembers } from './members.ts';

/** 1.NP a 2.NP se stropem (schodiště v něm vyřízne otvor) a skupina dvou stěn v 1.NP. */
function setup() {
  const f = fixture();
  const [second] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const slabType = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  f.run('slab.create', {
    storeyId: second,
    typeId: slabType,
    rect: { a: vec(0, 0), b: vec(12000, 6000) },
    topOffset: 0,
  });
  const a = f.line(vec(0, 0), vec(6000, 0));
  const b = f.line(vec(0, 0), vec(0, 6000));
  const [group] = f.run('group.create', { memberIds: [a, b], name: 'Jádro' });
  return { f, a, b, group: group as Id };
}

describe('revize 04-3: prvky nakreslené v úpravách skupiny podle registru druhů', () => {
  it('revize 04-3: schodiště patří mezi nakreslené; jeho zábradlí a otvor ve stropě jdou s ním, samy ne', () => {
    const { f, group } = setup();
    const base = f.model;
    const [stair, railing] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(1500, 1500),
      width: 1000,
      railings: 'right',
    });
    const holes = Object.values(f.model.slabOpenings).filter((o) => o.generator);
    expect(holes).toHaveLength(1);
    expect(f.model.railings[railing as Id]).toBeTruthy();
    expect(drawnSince(base, f.model)).toEqual([stair]);
    f.run('group.setMembers', { groupId: group, add: drawnSince(base, f.model) });
    expect(leafMembers(f.model, group)).toContain(stair);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 04-3: stěna, deska, místnost, kóta, elektro a výšková kóta zůstaly; otvor jde se stěnou', () => {
    const { f, a } = setup();
    const base = f.model;
    const wall = f.line(vec(6000, 0), vec(6000, 6000));
    f.run('opening.create', { wallId: wall, offset: 1000, width: 900, height: 2100, sill: 0 });
    const [level] = f.run('planLevelDim.create', { storeyId: f.storeyId, point: vec(3000, 3000) });
    const [dim] = f.run('dimension.create', {
      kind: 'length',
      ref: { wallId: wall, face: 'ref' },
      viewId: f.viewId,
    });
    // Zábradlí a 2D kresba členem skupiny být nemohou (registr: groupMember null).
    const [railing] = f.run('railing.create', {
      storeyId: f.storeyId,
      segments: [{ kind: 'free', points: [vec(2000, 4000), vec(4000, 4000)] }],
    });
    f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'line', a: vec(500, 5000), b: vec(2500, 5000) },
    });
    // Otvor do stěny, která už ve skupině je, patří skupině své stěny – znovu se nepřidává.
    f.run('opening.create', { wallId: a, offset: 1000, width: 900, height: 2100, sill: 0 });
    expect(drawnSince(base, f.model).sort()).toEqual([wall, level, dim, railing].sort());
  });

  it('revize 04-3: skupina vytvořená v úpravách se vnoří celá, její prvky zvlášť ne', () => {
    const { f, group } = setup();
    f.run('group.copy', { groupId: group, vector: vec(0, 10000), linked: true });
    const base = f.model;
    const c = f.line(vec(8000, 0), vec(10000, 0));
    const d = f.line(vec(8000, 2000), vec(10000, 2000));
    const [inner] = f.run('group.create', { memberIds: [c, d], name: 'Výklenek' });
    expect(drawnSince(base, f.model)).toEqual([inner]);
    f.run('group.setMembers', { groupId: group, add: [inner] });
    expect(f.model.groups[group]?.memberIds).toContain(inner);
    expect(leafMembers(f.model, group)).toEqual(expect.arrayContaining([c, d]));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 04-3: klíče výběru, které skupiny neznají, jsou z registru – značka řezu a 2D kresba', () => {
    // Pracovní deska je od E4f / 3 členem skupiny (jde se svými skříňkami, group/worktops.ts).
    // Značka 2D (Z1) členem skupiny zatím není (STAV-kresba-2d, Rozhodl Code Z1).
    // Základ jde za svou stěnou, i když je ve skupině; členem sám zatím není (STAV-zaklady, Rozhodl Code 20).
    // Podhled přes místnost jde za ní; členem zatím není (STAV-podhledy, Rozhodl Code).
    // Kaslík jde za svým trámem, i když je ve skupině; členem sám zatím není (STAV-kaslik, Rozhodl Code 9).
    expect(UNGROUPED_KEYS).toEqual([
      ...['footingIds', 'ceilingIds', 'beamBoxIds', 'sectionIds', 'draftIds', 'symbolIds'],
    ]);
    // Volné zábradlí je členem samo (návrhy 12-30 / A20), na schodišti jde se schodištěm.
    expect(rulesFor('railing').groupMember).toBe('railing');
    expect(UNGROUPED_KEYS).not.toContain('railingIds');
    // Každý druh, který členem být může a jde vybrat, má klíč mimo tento seznam.
    for (const k of ELEMENT_KINDS) {
      const key = pickKeyOfKind(k);
      if (key && rulesFor(k).groupMember) expect(UNGROUPED_KEYS, k).not.toContain(key);
    }
  });
});
