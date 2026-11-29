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

/** Jedna vazba: krokev, sloupek a obecný trám (vymyšlená data). */
function truss() {
  const f = fixture();
  const beam = (p: Record<string, unknown>) =>
    f.run('beam.create', { storeyId: f.storeyId, ...p })[0] as string;
  const rafter = beam({ role: 'rafter', start: { x: 0, y: 0, z: 3000 }, end: { x: 4000, y: 0, z: 6000 } });
  const post = beam({ role: 'post', start: { x: 2000, y: 0, z: 0 }, end: { x: 2000, y: 0, z: 2500 } });
  const plain = beam({ start: { x: 0, y: 1000, z: 0 }, end: { x: 3000, y: 1000, z: 0 }, status: 'existing' });
  return { f, rafter, post, plain };
}

describe('rozhodnutí 11 / krovy S4a: trámy v IFC (ověřeno knihovnou web-ifc)', () => {
  it('rozhodnutí 11: krokev IfcMember RAFTER, sloupek IfcColumn, obecný IfcBeam – GlobalId trámu, typ se značkou', () => {
    const { f, rafter, post, plain } = truss();
    const m = open(exportIfc(f.model));
    const members = m.lines(WebIFC.IFCMEMBER);
    expect(members.map((e) => [e.GlobalId.value, e.PredefinedType.value])).toEqual([[rafter, 'RAFTER']]);
    expect(m.lines(WebIFC.IFCCOLUMN).map((e) => e.GlobalId.value)).toEqual([post]);
    expect(m.lines(WebIFC.IFCBEAM).map((e) => e.GlobalId.value)).toEqual([plain]);
    expect(m.lines(WebIFC.IFCMEMBERTYPE).map((t) => [t.Name.value, t.Tag.value])).toEqual([
      ['80/160 C24', 'T2'],
    ]);
    const contained = m
      .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
      .flatMap((r) =>
        r.RelatedElements.map((e: { value: number }) => api.GetLine(m.id, e.value).GlobalId.value),
      );
    expect(contained).toEqual(expect.arrayContaining([rafter, post, plain]));
    m.close();
  });

  it('rozhodnutí 11: tělo = IfcExtrudedAreaSolid z obdélníku průřezu o délce osy, materiál dřevo C24', () => {
    const { f } = truss();
    const m = open(exportIfc(f.model));
    const solids = m.lines(WebIFC.IFCEXTRUDEDAREASOLID);
    const depths = solids.map((s) => Math.round(s.Depth.value));
    expect(depths).toEqual(expect.arrayContaining([5000, 2500, 3000]));
    const rects = m.lines(WebIFC.IFCRECTANGLEPROFILEDEF).map((p) => [p.XDim.value, p.YDim.value]);
    expect(rects).toEqual(
      expect.arrayContaining([
        [80, 160],
        [140, 140],
        [100, 100],
      ]),
    );
    const names = m.lines(WebIFC.IFCMATERIAL).map((x) => x.Name.value);
    expect(names).toContain('Dřevo – rostlé C24');
    expect(m.lines(WebIFC.IFCMATERIALPROFILESETUSAGE)).toHaveLength(3);
    m.close();
  });

  it('rozhodnutí 11: web-ifc spočítá těleso krokve ve skutečné poloze (výška konců ± polovina průřezu)', () => {
    const { f, rafter } = truss();
    const m = open(exportIfc(f.model));
    const el = m.lines(WebIFC.IFCMEMBER).find((e) => e.GlobalId.value === rafter);
    const flat = api.GetFlatMesh(m.id, el.expressID);
    const ys: number[] = [];
    const xs: number[] = [];
    for (let i = 0; i < flat.geometries.size(); i++) {
      const g = flat.geometries.get(i);
      const geo = api.GetGeometry(m.id, g.geometryExpressID);
      const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
      const t = g.flatTransformation as number[];
      const at = (a: ArrayLike<number>, k: number) => a[k] ?? 0;
      for (let k = 0; k < v.length; k += 6) {
        const p = [at(v, k), at(v, k + 1), at(v, k + 2)] as const;
        xs.push(at(t, 0) * p[0] + at(t, 4) * p[1] + at(t, 8) * p[2] + at(t, 12));
        ys.push(at(t, 1) * p[0] + at(t, 5) * p[1] + at(t, 9) * p[2] + at(t, 13));
      }
    }
    // web-ifc převádí mm na metry a výšku na osu Y; krokev 3000 → 6000, průřez 160 kolmo (sklon 36,87°).
    const dz = 0.08 * Math.cos(Math.atan2(3, 4));
    expect(Math.min(...ys)).toBeCloseTo(3 - dz, 2);
    expect(Math.max(...ys)).toBeCloseTo(6 + dz, 2);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(4 + 2 * 0.08 * Math.sin(Math.atan2(3, 4)), 2);
    m.close();
  });
});

describe('K3 / knihovna profilů v IFC (ověřeno web-ifc)', () => {
  it('K3 / profil IPE a jekl: IfcIShapeProfileDef a IfcRectangleHollowProfileDef s rozměry, šikmý konec jako Brep', () => {
    const f = fixture();
    const beam = (p: Record<string, unknown>) => f.run('beam.create', { storeyId: f.storeyId, ...p });
    beam({ typeId: 'beam-type-ipe-200', start: { x: 0, y: 0, z: 2600 }, end: { x: 4000, y: 0, z: 2600 } });
    beam({
      typeId: 'beam-type-rhs-100-5',
      start: { x: 0, y: 2000, z: 0 },
      end: { x: 3000, y: 2000, z: 1500 },
      endCut: { kind: 'vertical' },
    });
    const m = open(exportIfc(f.model));
    const ipe = m.lines(WebIFC.IFCISHAPEPROFILEDEF);
    expect(ipe.map((p) => [p.OverallWidth.value, p.OverallDepth.value, p.WebThickness.value])).toContainEqual(
      [100, 200, 5.6],
    );
    const rhs = m.lines(WebIFC.IFCRECTANGLEHOLLOWPROFILEDEF);
    expect(rhs.map((p) => p.WallThickness.value)).toContain(5);
    expect(m.lines(WebIFC.IFCFACETEDBREP).length).toBeGreaterThanOrEqual(4);
    m.close();
  });
});
