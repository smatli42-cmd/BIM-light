// STAV-strechy P3 / 5: čelní prkno (IfcCovering CLADDING) a okapní žlab (IfcPipeSegment GUTTER) jako
// část IfcRoof s tělem a materiálem, ověřeno knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

describe('STAV-strechy P3 / 5: čelní prkno a žlab v IFC', () => {
  it('STAV-strechy P3 / 5: sedlová – 2 × žlab GUTTER a 2 × prkno CLADDING v IfcRoof, s tělem a materiálem', () => {
    const f = fixture();
    f.run('roofType.setEdgeProfiles', { typeId: 'roof-type-tiles-240', fascia: {}, gutter: {} });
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
    const gutters = lines(WebIFC.IFCPIPESEGMENT).filter((x) => x.PredefinedType.value === 'GUTTER');
    const fascias = lines(WebIFC.IFCCOVERING).filter((x) => x.PredefinedType.value === 'CLADDING');
    expect(gutters).toHaveLength(2);
    expect(fascias).toHaveLength(2);
    for (const x of [...gutters, ...fascias])
      expect(api.GetFlatMesh(id, x.expressID).geometries.size()).toBeGreaterThan(0);
    const roof = lines(WebIFC.IFCROOF)[0];
    const agg = lines(WebIFC.IFCRELAGGREGATES).find((a) => a.RelatingObject.value === roof.expressID);
    const parts = agg.RelatedObjects.map((r: { value: number }) => r.value);
    for (const x of [...gutters, ...fascias]) expect(parts).toContain(x.expressID);
    const mat = lines(WebIFC.IFCRELASSOCIATESMATERIAL).filter((r) =>
      r.RelatedObjects.some((o: { value: number }) => o.value === gutters[0].expressID),
    );
    expect(mat).toHaveLength(1);
    api.CloseModel(id);
  });
});
