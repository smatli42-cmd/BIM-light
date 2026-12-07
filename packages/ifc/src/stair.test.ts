import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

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

describe('katalog-schodiste 36: schodiště v IFC (ověřeno knihovnou web-ifc)', () => {
  it('katalog-schodiste 36: U s podestou – IfcStair HALF_TURN_STAIR, dvě IfcStairFlight, IfcSlab LANDING, Pset_StairCommon', () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'U-landing',
      origin: { x: 0, y: 0 },
      gap: 100,
      railings: 'left',
    });
    const m = open(exportIfc(f.model));
    const stairs = m.lines(WebIFC.IFCSTAIR);
    expect(stairs.map((s) => [s.GlobalId.value, s.PredefinedType.value, s.ObjectType.value])).toEqual([
      [stairId, 'HALF_TURN_STAIR', 'Monolitické'],
    ]);
    const flights = m.lines(WebIFC.IFCSTAIRFLIGHT);
    expect(flights.map((x) => x.NumberOfRisers.value)).toEqual([9, 9]);
    // Podesta U se zrcadlem = dva čtverce v lomech a pás mezi nimi (layout.ts).
    const landings = m.lines(WebIFC.IFCSLAB).filter((x) => x.PredefinedType.value === 'LANDING');
    expect(landings).toHaveLength(3);
    expect(m.lines(WebIFC.IFCRELAGGREGATES).some((r) => r.RelatedObjects.length === 5)).toBe(true);
    expect(m.lines(WebIFC.IFCPROPERTYSET).some((p) => p.Name.value === 'Pset_StairCommon')).toBe(true);
    expect(m.lines(WebIFC.IFCRELCONNECTSELEMENTS)).toHaveLength(1);
    const flat = api.GetFlatMesh(m.id, flights[0].expressID);
    expect(flat.geometries.size()).toBeGreaterThan(0);
    m.close();
  });

  it('katalog-schodiste 36: schodnicové schodiště – schodnice jako IfcMember STRINGER, typ s konstrukcí', () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [typeId] = f.run('stairType.create', { from: 'schodnicove' });
    f.run('stair.createPreset', { storeyId: f.storeyId, shape: 'straight', origin: { x: 0, y: 0 }, typeId });
    const m = open(exportIfc(f.model));
    expect(m.lines(WebIFC.IFCMEMBER).map((x) => x.PredefinedType.value)).toEqual(['STRINGER']);
    expect(m.lines(WebIFC.IFCSTAIRTYPE).map((t) => t.ElementType.value)).toContain('Trámové (schodnicové)');
    m.close();
  });
});

describe('katalog-schodiste 9b: sloupek a patky ocelového schodiště v IFC (S5a)', () => {
  it('katalog-schodiste 9b: sloupek = IfcMember POST, patky = IfcFooting PAD_FOOTING, díly schodiště v IfcRelAggregates', () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [typeId] = f.run('stairType.create', { from: 'bocni-schodnice' });
    const [stairId = ''] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'L-landing',
      origin: { x: 0, y: 0 },
      typeId,
      startFooting: { length: 1100, width: 500, height: 150 },
    });
    f.run('stair.addSupport', { stairId, footing: true });
    const m = open(exportIfc(f.model));
    const posts = m.lines(WebIFC.IFCMEMBER).filter((x) => x.PredefinedType.value === 'POST');
    expect(posts.map((x) => x.Name.value)).toEqual(['support:1']);
    const footings = m.lines(WebIFC.IFCFOOTING);
    expect(footings.map((x) => [x.Name.value, x.PredefinedType.value]).sort()).toEqual([
      ['footing:start', 'PAD_FOOTING'],
      ['support:1:footing', 'PAD_FOOTING'],
    ]);
    const agg = m.lines(WebIFC.IFCRELAGGREGATES).find((r) => r.RelatedObjects.length > 4)!;
    const ids = new Set(agg.RelatedObjects.map((o: { value: number }) => o.value));
    for (const e of [...posts, ...footings]) expect(ids.has(e.expressID)).toBe(true);
    m.close();
  });
});

describe('navrh-schodiste-ai-2-rozhodnuti C7: skladba v IFC', () => {
  it('navrh-schodiste-ai-2-rozhodnuti C7: dva středové pásy (Z3) – dva IfcMember STRINGER, stupnice v IfcStairFlight', () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: { x: 0, y: 0 },
    });
    f.run('stair.setAssembly', { stairId, from: 'stredove-pasy' });
    const m = open(exportIfc(f.model));
    const members = m.lines(WebIFC.IFCMEMBER).filter((x) => x.PredefinedType.value === 'STRINGER');
    expect(members).toHaveLength(2);
    expect(m.lines(WebIFC.IFCSTAIRFLIGHT)).toHaveLength(1);
    expect(m.lines(WebIFC.IFCSTAIR)[0].ObjectType.value).toBe('Trámové (schodnicové)');
    m.close();
  });

  it('navrh-schodiste-ai-2 K4: točité = CURVED_RUN_STAIR s ramenem CURVED, vřetenové = SPIRAL_STAIR, vřeteno IfcMember POST', () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const at = (x: number, shape: string) =>
      f.run('stair.createPreset', { storeyId: f.storeyId, shape, origin: { x, y: 0 }, direction: 90 })[0];
    const curved = at(0, 'curved');
    const spiral = at(6000, 'spiral');
    const m = open(exportIfc(f.model));
    const types = new Map(m.lines(WebIFC.IFCSTAIR).map((s) => [s.GlobalId.value, s.PredefinedType.value]));
    expect(types.get(curved)).toBe('CURVED_RUN_STAIR');
    expect(types.get(spiral)).toBe('SPIRAL_STAIR');
    const flights = m
      .lines(WebIFC.IFCSTAIRFLIGHT)
      .map((x) => x.PredefinedType.value)
      .sort();
    expect(flights).toEqual(['CURVED', 'SPIRAL']);
    const posts = m.lines(WebIFC.IFCMEMBER).filter((x) => x.PredefinedType.value === 'POST');
    expect(posts).toHaveLength(1);
    m.close();
  });
});
