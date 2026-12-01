import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

describe('STAV-steny-tvar / lichoběžník 4: IFC (IfcWall s tělem lichoběžníku, ověřeno web-ifc)', () => {
  it('tělo je vytažený lichoběžník 450 → 300 s otvorem, skladba z typu', () => {
    const f = fixture();
    const [w] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } },
      thicknessStart: 450,
      thicknessEnd: 300,
    });
    f.run('opening.create', { wallId: w, offset: 2000, width: 1000 });
    const text = exportIfc(f.model);
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    const ids = (t: number) => api.GetLineIDsWithType(id, t);
    expect(ids(WebIFC.IFCWALL).size()).toBe(1);
    expect(ids(WebIFC.IFCMATERIALLAYERSETUSAGE).size()).toBe(1);
    const profile = api.GetLine(id, ids(WebIFC.IFCARBITRARYCLOSEDPROFILEDEF).get(0));
    const poly = api.GetLine(id, profile.OuterCurve.value);
    const ys = poly.Points.map((p: { value: number }) => api.GetLine(id, p.value).Coordinates[1].value);
    expect(Math.max(...ys)).toBeCloseTo(450, 6);
    expect(ys.some((y: number) => Math.abs(y - 300) < 1e-6)).toBe(true);
    let meshes = 0;
    api.StreamAllMeshes(id, (mesh) => {
      if (mesh.geometries.size() > 0) meshes++;
    });
    expect(meshes).toBe(1);
    api.CloseModel(id);
  });
});

describe('STAV-steny-tvar / obrys 4: IFC (IfcWall s tělem vytaženým z obrysu)', () => {
  it('stěna z obrysu je IfcWall s geometrií', () => {
    const f = fixture();
    f.run('wall.fromOutline', {
      storeyId: f.storeyId,
      typeId: f.type('ŽB stěna 200'),
      outline: {
        points: [
          { x: 0, y: 0 },
          { x: 2000, y: 0 },
          { x: 2000, y: 1000 },
          { x: 0, y: 1000 },
        ],
        bulges: [0, 0, 1, 0],
      },
    });
    const text = exportIfc(f.model);
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    expect(api.GetLineIDsWithType(id, WebIFC.IFCWALL).size()).toBe(1);
    let meshes = 0;
    api.StreamAllMeshes(id, (mesh) => {
      if (mesh.geometries.size() > 0) meshes++;
    });
    expect(meshes).toBe(1);
    api.CloseModel(id);
  });
});
