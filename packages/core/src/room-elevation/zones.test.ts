import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { testBath } from './test-room.ts';
import { elevationZoneAt, elevationZones } from './zones.ts';
import { faceZoneBoundaries, nearestZoneSnap } from './zone-snaps.ts';
import { tileLookOf } from '../testing/tile-look.ts';

function bath() {
  const f = fixture();
  const b = testBath(f);
  const [id] = f.run('roomElevation.create', { roomId: b.roomId });
  const zones = () => elevationZones(f.model, id!);
  const face = (wallId: string) => zones().find((z) => z.wallId === wallId)!;
  return { f, ...b, id: id!, zones, face };
}

describe('navrh-pohled-steny-edit 2: zóny ve výkresu obkladu', () => {
  it('každá stěna má pásy sokl, obklad, malba; podlaha a strop jsou plochy bez hranice', () => {
    const { zones } = bath();
    const a = zones().filter((z) => z.panel.mark === 'A');
    expect(a.map((z) => [z.index, z.v0, z.v1 > 2100])).toEqual([
      [0, 0, false],
      [1, 100, false],
      [2, 2100, true],
    ]);
    expect(a.map((z) => z.boundary)).toEqual([true, true, false]);
    expect(
      zones()
        .filter((z) => z.place !== 'wall')
        .map((z) => z.place),
    ).toEqual(['floor', 'ceiling']);
  });

  it('zásah: hranice do tolerance má přednost před plochou, jinak pás pod kurzorem', () => {
    const { f, id, zones } = bath();
    const a = zones().find((z) => z.panel.mark === 'A' && z.index === 1)!;
    const x = (a.x0 + a.x1) / 2;
    expect(elevationZoneAt(f.model, id, { x, y: 2108 }, 10)).toMatchObject({
      boundary: true,
      zone: { index: 1 },
    });
    expect(elevationZoneAt(f.model, id, { x, y: 1000 }, 10)).toMatchObject({
      boundary: false,
      zone: { index: 1 },
    });
    expect(elevationZoneAt(f.model, id, { x, y: 50 }, 10)?.zone.index).toBe(0);
    expect(elevationZoneAt(f.model, id, { x: a.x0 - 500, y: -5000 }, 10)).toBeNull();
  });

  it('přichycení výšky obkladu: celé řady od rohu, parapet a nadpraží okna, nadpraží dveří', () => {
    const { f, roomId, north, west, face } = bath();
    const room = f.model.rooms[roomId]!;
    const n = face(north);
    const top = faceZoneBoundaries(f.model, room, north, n.side!).find((b) => b.index === 1)!;
    expect(top).toMatchObject({ top: 2100, min: 101 });
    const v = (kind: string) => top.snaps.filter((s) => s.kind === kind).map((s) => s.v);
    // Obklad 300×600, spára 2, od rohu z výšky 100: horní hrany řad 700, 1302, 1904, 2506.
    expect(v('row').slice(0, 3)).toEqual([700, 1302, 1904]);
    expect(v('sill')).toEqual([1500]);
    expect(v('head')).toEqual([2100]);
    expect(nearestZoneSnap(top.snaps, 1910, 20)).toMatchObject({ v: 1904, label: 'celá řada 3' });
    const w = faceZoneBoundaries(f.model, room, west, face(west).side!).find((b) => b.index === 1)!;
    expect(w.snaps.find((s) => s.kind === 'head')).toMatchObject({ v: 1970, label: 'nadpraží dveří' });
  });

  it('přichycení: výška jiné stěny s vlastními zónami; na střed jen výšky, kde řady znovu sednou', () => {
    const { f, roomId, north, west, face } = bath();
    const side = face(north).side!;
    f.run('covering.setZone', { roomId, wallId: north, side, index: 1, top: 1500 });
    const room = () => f.model.rooms[roomId]!;
    const w = faceZoneBoundaries(f.model, room(), west, face(west).side!).find((b) => b.index === 1)!;
    expect(w.snaps.find((s) => s.kind === 'zone')?.v).toBe(1500);
    const [typeId] = f.run('coveringType.create', {
      name: 'Mozaika 200 na střed',
      kind: 'tiling',
      appearanceId: tileLookOf(f, { width: 200, height: 200, joint: 0 }),
      align: 'center',
    });
    f.run('covering.setZone', { roomId, index: 1, typeId });
    const c = faceZoneBoundaries(f.model, room(), west, face(west).side!).find((b) => b.index === 1)!;
    // Z výšky 100 po 200 mm: 1, 3, 5… celých řad (střed dlaždice ve středu pásu).
    expect(
      c.snaps
        .filter((s) => s.kind === 'row')
        .map((s) => s.v)
        .slice(0, 3),
    ).toEqual([300, 700, 1100]);
  });
});
