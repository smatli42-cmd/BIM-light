import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture, room } from '../../core/src/testing/fixture.ts';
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

/** Dům 10 × 6 m se sedlovou střechou 40° (štíty na kratších stranách). */
function house() {
  const f = fixture();
  const walls = room(f, 10000, 6000);
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: -300, y: -300 }, b: { x: 10300, y: 6300 } },
    shape: 'gable',
    slope: 40,
  });
  return { f, walls, roofId: roofId as string };
}

describe('prvky stavby 11: střecha v IFC jako IfcRoof z IfcSlab ROOF (ověřeno knihovnou web-ifc)', () => {
  it('prvky stavby 11: IfcRoof s GlobalId střechy, dvě roviny IfcSlab ROOF v IfcRelAggregates, typ IfcRoofType', () => {
    const { f, roofId } = house();
    const m = open(exportIfc(f.model));
    const roofs = m.lines(WebIFC.IFCROOF);
    expect(roofs.map((r) => r.GlobalId.value)).toEqual([roofId]);
    const slabs = m.lines(WebIFC.IFCSLAB).filter((s) => s.PredefinedType.value === 'ROOF');
    expect(slabs).toHaveLength(2);
    const agg = m.lines(WebIFC.IFCRELAGGREGATES).find((r) => r.RelatingObject.value === roofs[0].expressID);
    // 2 roviny; podbití typ bez zapnutí nemá (fronta-pripominek PR1209-2).
    expect(agg.RelatedObjects).toHaveLength(2);
    const types = m.lines(WebIFC.IFCROOFTYPE);
    expect(types.map((t) => t.Tag.value)).toEqual(['R1']);
    const contained = m
      .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
      .flatMap((r) => r.RelatedElements.map((e: { value: number }) => e.value));
    expect(contained).toContain(roofs[0].expressID);
    expect(m.lines(WebIFC.IFCPROPERTYSET).map((p) => p.Name.value)).toContain('Pset_RoofCommon');
    m.close();
  });

  it('prvky stavby 11: roviny nesou skladbu (IfcMaterialLayerSetUsage AXIS3) s vrstvami typu R1 a tělo Brep', () => {
    const { f } = house();
    const m = open(exportIfc(f.model));
    const comp = Object.values(f.model.compositions).find((c) =>
      Object.values(f.model.roofTypes).some((t) => t.mark === 'R1' && t.compositionId === c.id),
    );
    const sets = m.lines(WebIFC.IFCMATERIALLAYERSET).filter((s) => s.LayerSetName.value.includes('pálená'));
    expect(sets).toHaveLength(1);
    expect(sets[0].MaterialLayers).toHaveLength(comp?.layers.length ?? -1);
    const usage = m
      .lines(WebIFC.IFCMATERIALLAYERSETUSAGE)
      .find((u) => u.ForLayerSet.value === sets[0].expressID);
    expect(usage.LayerSetDirection.value).toBe('AXIS3');
    expect(usage.OffsetFromReferenceLine.value).toBeLessThan(0);
    // Tělo každé roviny = uzavřené těleso; web-ifc z něj spočítá trojúhelníky.
    const slab = m.lines(WebIFC.IFCSLAB).find((s) => s.PredefinedType.value === 'ROOF');
    const mesh = api.GetFlatMesh(m.id, slab.expressID);
    expect(mesh.geometries.size()).toBeGreaterThan(0);
    m.close();
  });

  it('střechy S3: stěna připojená ke střeše je v IFC těleso Brep ve tvaru štítu (vrchol pod hřebenem)', () => {
    const { f, walls } = house();
    f.run('wall.attachRoof', { wallIds: [walls[0]] });
    const m = open(exportIfc(f.model));
    const wall = m.lines(WebIFC.IFCWALL).find((w) => w.GlobalId.value === walls[0]);
    const shape = api.GetLine(m.id, wall.Representation.value);
    const reps = shape.Representations.map((r: { value: number }) => api.GetLine(m.id, r.value));
    expect(reps.map((r: { RepresentationType: { value: string } }) => r.RepresentationType.value)).toContain(
      'Brep',
    );
    const flat = api.GetFlatMesh(m.id, wall.expressID);
    let maxZ = -Infinity;
    for (let i = 0; i < flat.geometries.size(); i++) {
      const g = flat.geometries.get(i);
      const geo = api.GetGeometry(m.id, g.geometryExpressID);
      const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
      const t = g.flatTransformation as number[];
      const at = (a: ArrayLike<number>, i: number) => a[i] ?? 0;
      for (let k = 0; k < v.length; k += 6) {
        const y = at(t, 1) * at(v, k) + at(t, 5) * at(v, k + 1) + at(t, 9) * at(v, k + 2) + at(t, 13);
        maxZ = Math.max(maxZ, y);
      }
    }
    // web-ifc převádí mm na metry a výšku na osu Y: vrchol štítu = spodní líc krokví v hřebeni (5,769 m) –
    // SDK a parozábrana končí na vnitřním líci štítové zdi (fronta-pripominek PR1209-3).
    expect(maxZ).toBeCloseTo(5.769, 2);
    m.close();
  });
});
