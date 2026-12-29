import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { vec } from '../../core/src/geometry/index.ts';
import { fixture, room } from '../../core/src/testing/fixture.ts';
import { roomGeometry } from '../../core/src/room/geometry.ts';
import { exportIfc } from './export.ts';
import { ifcReader } from './testing.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

function open(text: string) {
  const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
  const lines = (type: number) => {
    const v = api.GetLineIDsWithType(id, type);
    return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
  };
  return { id, lines, close: () => api.CloseModel(id) };
}

describe('prvky stavby 9: místnost v IFC jako IfcSpace (ověřeno knihovnou web-ifc)', () => {
  it('prvky stavby 9: IfcSpace s číslem, názvem, obrysem, výškou, Pset_SpaceCommon a Qto pod podlažím', () => {
    const f = fixture();
    room(f);
    const [id] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Pokoj' });
    const m = open(exportIfc(f.model));
    const spaces = m.lines(WebIFC.IFCSPACE);
    expect(spaces.map((s) => [s.GlobalId.value, s.Name.value, s.LongName.value])).toEqual([
      [id, '1.01', 'Pokoj'],
    ]);
    const solid = m.lines(WebIFC.IFCEXTRUDEDAREASOLID).find((e) => Math.abs(e.Depth.value - 3000) < 1e-6);
    expect(solid).toBeTruthy();
    const agg = m
      .lines(WebIFC.IFCRELAGGREGATES)
      .find((r) =>
        r.RelatedObjects.some((o: { value: number }) => api.GetLine(m.id, o.value).GlobalId?.value === id),
      );
    expect(api.GetLine(m.id, agg.RelatingObject.value).Name.value).toBe('1.NP');
    const psets = m.lines(WebIFC.IFCPROPERTYSET).map((p) => p.Name.value);
    expect(psets).toContain('Pset_SpaceCommon');
    const area = m.lines(WebIFC.IFCQUANTITYAREA).find((q) => q.Name.value === 'NetFloorArea');
    expect(area.AreaValue.value).toBe(12);
    m.close();
  });

  it('ČSN 73 4301: pilíř uvnitř je v IFC vnitřní křivka profilu (IfcArbitraryProfileDefWithVoids)', () => {
    const f = fixture();
    room(f);
    f.line(vec(1000, 1500), vec(1300, 1500), { referenceLine: 'axis' });
    f.run('room.create', { storeyId: f.storeyId, point: vec(3000, 500) });
    const m = open(exportIfc(f.model));
    expect(m.lines(WebIFC.IFCARBITRARYPROFILEDEFWITHVOIDS)).toHaveLength(1);
    m.close();
  });

  it('kontrola výstupů 2026-12-29 (V-6): tělo místnosti v podkroví končí na šikmině a má objem jako Qto', async () => {
    const f = fixture();
    const walls = room(f, 5000, 6000);
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 1000 },
      rect: { a: vec(-300, -300), b: vec(5300, 6300) },
    });
    f.run('wall.attachRoof', { wallIds: walls, roofId });
    const top = { kind: 'height', value: 2600 };
    const [id = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2500, 3000), top });
    const volume = roomGeometry(f.model, f.model.rooms[id]!).volume / 1e9;
    expect(volume).toBeLessThan(5 * 6 * 2.6 - 5);
    const ifc = (await ifcReader())(exportIfc(f.model));
    const [space] = ifc.lines(WebIFC.IFCSPACE);
    const body = ifc.body(space!.expressID);
    expect(body.open).toBe(0);
    expect(body.volume / 1e9).toBeCloseTo(volume, 3);
    ifc.close();
  });

  it('Rozhodl Code 38: vzduch nad nízkou předstěnou je i v těle místnosti v IFC, pod předstěnou ne', async () => {
    const f = fixture();
    const [wallId] = room(f);
    const [id = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const empty = roomGeometry(f.model, f.model.rooms[id]!).volume;
    f.run('wallFront.create', { wallId, at: vec(2000, 1500), from: 900, to: 2400, height: 1200 });
    const volume = roomGeometry(f.model, f.model.rooms[id]!).volume;
    expect(volume).toBeLessThan(empty);
    const ifc = (await ifcReader())(exportIfc(f.model));
    const body = ifc.body(ifc.lines(WebIFC.IFCSPACE)[0]!.expressID);
    expect(body.open).toBe(0);
    expect(body.volume / 1e9).toBeCloseTo(volume / 1e9, 3);
    ifc.close();
  });

  it('kontrola výstupů 2026-12-29 (V-7): zvýšená podlaha zvedne i tělo místnosti', async () => {
    const f = fixture();
    room(f);
    const [id = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    f.run('room.update', { roomId: id, floorOffset: 150 });
    const height = roomGeometry(f.model, f.model.rooms[id]!).height;
    const ifc = (await ifcReader())(exportIfc(f.model));
    const [space] = ifc.lines(WebIFC.IFCSPACE);
    const { box } = ifc.body(space!.expressID);
    expect([box[2], box[5]].map(Math.round)).toEqual([150, Math.round(150 + height)]);
    ifc.close();
  });
});
