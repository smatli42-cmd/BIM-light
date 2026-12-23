// Revize 2026-12-24 (RD-33): přenos změny do propojené instance nahradí její prvky novými – co na nich visí
// zvenku (zásuvka, strop, vršek stěny, vazba na střechu, základ), přejde na nástupce, nic nezmizí ani neosiří.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { leafMembers } from './members.ts';

const slabType = (f: Fixture) => Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
const dangling = (f: Fixture) => checkIntegrity(f.model).filter((i) => i.kind === 'dangling-ref');

/** Místnost jako skupina a její propojená kopie 20 m vpravo; vrací stěny kopie. */
function linkedRooms() {
  const f = fixture();
  const walls = room(f);
  const [g = ''] = f.run('group.create', { memberIds: walls });
  const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(20000, 0) });
  const source = () => leafMembers(f.model, g);
  return { f, source, copy: () => leafMembers(f.model, g2) };
}

describe('revize 2026-12-24 RD-33: přenos do propojené instance nechá, co na ní visí zvenku', () => {
  it('RD-33: zásuvka na stěně instance přejde na nástupce a jde s ním', () => {
    const { f, source, copy } = linkedRooms();
    const type = Object.values(f.model.electroTypes)[0]?.id;
    const [e = ''] = f.run('electro.create', {
      typeId: type,
      wallId: copy()[1],
      offset: 1000,
      storeyId: f.storeyId,
    });
    f.run('wall.setType', { wallIds: [source()[1]], typeId: f.type('Příčka 125') });
    const host = f.model.electroElements[e]?.host;
    expect(host).toMatchObject({ kind: 'wall', wallId: copy()[1], offset: 1000 });
    expect(dangling(f)).toEqual([]);
  });

  it('RD-33: zásuvka, která je členem skupiny, se po posunu počátku stěny neposune v kopii dvakrát', () => {
    const f = fixture();
    const walls = room(f);
    const typeId = Object.values(f.model.electroTypes)[0]?.id;
    const at = { typeId, wallId: walls[0], offset: 1500, storeyId: f.storeyId };
    const [e = ''] = f.run('electro.create', at);
    const [g = ''] = f.run('group.create', { memberIds: [...walls, e] });
    f.run('group.copy', { groupId: g, vector: vec(20000, 0) });
    f.run('wall.moveEndpoint', { wallId: walls[0], end: 'start', point: vec(0, -1000) });
    const offsets = Object.values(f.model.electroElements).map(
      (x) => x.host.kind === 'wall' && x.host.offset,
    );
    expect(offsets[0]).not.toBe(1500);
    expect(offsets[1]).toBe(offsets[0]);
  });

  it('RD-38: zásuvka přidaná na stěnu jedné instance nepřepíše prvky ostatních (nezmizí jejich kóty)', () => {
    const { f, source, copy } = linkedRooms();
    const was = copy();
    const type = Object.values(f.model.electroTypes)[0]?.id;
    f.run('electro.create', { typeId: type, wallId: source()[1], offset: 1000, storeyId: f.storeyId });
    expect(copy()).toEqual(was);
  });

  it('RD-33: strop na stěnách instance a stěna k desce instance zůstanou navázané', () => {
    const { f, source, copy } = linkedRooms();
    const rect = { a: vec(20000, 0), b: vec(24000, 3000) };
    const [s = ''] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: slabType(f),
      rect,
      topOffset: 3000,
    });
    const linksOf = () => {
      const el = f.model.elements[s];
      return new Set(el?.category === 'slab' ? (el.edges ?? []).flatMap((x) => x.link?.wallIds ?? []) : []);
    };
    const before = linksOf().size;
    expect(before).toBeGreaterThan(0);
    f.run('wall.setProperties', { wallIds: [source()[0]], properties: { loadBearing: true } });
    expect(linksOf().size).toBe(before);
    expect([...linksOf()].every((id) => copy().includes(id))).toBe(true);
    expect(dangling(f)).toEqual([]);
  });

  it('RD-33: střecha instance – stěna mimo skupinu, strop a střešní okno zůstanou na střeše', () => {
    const f = fixture();
    const w0 = f.line(vec(0, 0), vec(8000, 0));
    const [roof = ''] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(-300, -300), b: vec(8300, 6300) },
      shape: 'gable',
      slope: 40,
      refOffset: 2800,
    });
    const [g = ''] = f.run('group.create', { memberIds: [w0, roof] });
    const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 20000) });
    const roofOfCopy = () => leafMembers(f.model, g2).find((id) => f.model.elements[id]?.category === 'roof');
    const w = f.line(vec(4000, 21000), vec(4000, 25000));
    f.run('wall.attachRoof', { wallIds: [w], roofId: roofOfCopy() });
    const [win = ''] = f.run('roofWindow.place', {
      point: vec(2000, 21500),
      template: 'stresni-kyvne-78x118',
      sill: 1500,
    });
    f.run('wall.moveEndpoint', { wallId: w0, end: 'end', point: vec(7000, 0) });
    expect(f.wall(w).roofAttach?.roofId).toBe(roofOfCopy());
    expect(f.model.slabOpenings[win]?.hostIds).toEqual([roofOfCopy()]);
    expect(dangling(f)).toEqual([]);
  });

  it('RD-33: vikýř a krov na střeše instance se po změně sklonu ve zdroji přepočítají', () => {
    const roofAt = (f: Fixture, y: number) =>
      f.run('roof.create', {
        storeyId: f.storeyId,
        typeId: 'roof-type-tiles-240',
        rect: { a: vec(0, y), b: vec(10000, y + 8000) },
        shape: 'gable',
        slope: 40,
        refOffset: 2800,
      })[0] as Id;
    const equip = (f: Fixture, roofId?: Id) => {
      f.run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600 });
      f.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000 });
    };
    const shape = (f: Fixture) =>
      Object.values(f.model.elements)
        .flatMap((e) => (e.category === 'beam' ? [JSON.stringify([e.start, e.end])] : []))
        .sort();
    // Vzor: tatáž střecha bez skupiny, sklon změněný přímo.
    const plain = fixture();
    const own = roofAt(plain, 20000);
    equip(plain, own);
    plain.run('roof.update', { roofIds: [own], slope: 35 });
    const f = fixture();
    const roof = roofAt(f, 0);
    const wall = f.line(vec(0, -3000), vec(4000, -3000));
    const [g = ''] = f.run('group.create', { memberIds: [roof, wall] });
    const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 20000) });
    equip(
      f,
      leafMembers(f.model, g2).find((id) => f.model.elements[id]?.category === 'roof'),
    );
    f.run('roof.update', { roofIds: [roof], slope: 35 });
    expect(shape(plain).length).toBeGreaterThan(10);
    expect(shape(f)).toEqual(shape(plain));
    expect(dangling(f)).toEqual([]);
  });

  it('RD-33: stěna mimo skupinu napojená na stěnu instance zůstane napojená', () => {
    const { f, source, copy } = linkedRooms();
    const top = copy()[1] as Id;
    const out = f.line(vec(22000, 3300), vec(22000, 6000), {
      connections: [{ end: 'start', wallId: top, at: 'ATPATH' }],
    });
    const joints = () =>
      Object.values(f.model.relations).filter((r) => JSON.stringify(r).includes(out)).length;
    expect(joints()).toBe(1);
    f.run('wall.setProperties', { wallIds: [source()[0]], properties: { loadBearing: true } });
    expect(joints()).toBe(1);
  });
});
