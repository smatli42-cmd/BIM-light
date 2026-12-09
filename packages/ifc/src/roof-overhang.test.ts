// Pokyn uživatele 2026-12-01 (přesah střechy P1 + P2): roviny po vrstvách po ořezu v líci zdi a podbití
// okapu a štítu jako IfcCovering CEILING (část IfcRoof), ověřeno knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

describe('pokyn uživatele 2026-12-01 / přesah střechy v IFC', () => {
  it('přesah střechy: podbití 2 × okap + 4 × štít jako IfcCovering CEILING v IfcRoof, roviny po vrstvách', () => {
    const f = fixture();
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', eave: {}, gable: {} });
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 6000 } },
      shape: 'gable',
      slope: 40,
    });
    const text = exportIfc(f.model);
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    const lines = (type: number) => {
      const v = api.GetLineIDsWithType(id, type);
      return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
    };
    const cov = lines(WebIFC.IFCCOVERING).filter((x) => x.PredefinedType.value === 'CEILING');
    expect(cov.map((x) => x.Name.value).sort()).toEqual([
      'Podbití okapu',
      'Podbití okapu',
      'Podbití štítu',
      'Podbití štítu',
      'Podbití štítu',
      'Podbití štítu',
    ]);
    for (const x of cov) expect(api.GetFlatMesh(id, x.expressID).geometries.size()).toBeGreaterThan(0);
    const roof = lines(WebIFC.IFCROOF)[0];
    const agg = lines(WebIFC.IFCRELAGGREGATES).find((a) => a.RelatingObject.value === roof.expressID);
    expect(agg.RelatedObjects).toHaveLength(2 + 6);
    const plane = lines(WebIFC.IFCSLAB).find((s) => s.PredefinedType.value === 'ROOF');
    const rep = api.GetLine(id, api.GetLine(id, plane.Representation.value).Representations[0].value);
    // 7 vrstev + krokve v přesahu (navrh-presah-krokve: okap a 2 krajní krokve štítu).
    expect(rep.Items).toHaveLength(10);
    api.CloseModel(id);
  });
});
