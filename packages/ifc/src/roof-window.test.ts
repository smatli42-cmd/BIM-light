import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample } from '../../core/src/samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../../core/src/samples/scenes-stresni-okna.ts';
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
  return { lines, close: () => api.CloseModel(id) };
}

const N = 'navrh-stresni-okna E3 (IFC)';

describe(`${N}: ověřeno knihovnou web-ifc`, () => {
  it(`${N}: 4 střešní okna = IfcWindow SKYLIGHT, otvor IfcOpeningElement vyřízne IfcRoof, typy SKYLIGHT`, () => {
    const model = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
    const m = open(exportIfc(model));
    const wins = m.lines(WebIFC.IFCWINDOW);
    expect(wins).toHaveLength(4);
    expect(wins.every((w) => w.PredefinedType.value === 'SKYLIGHT')).toBe(true);
    const types = m.lines(WebIFC.IFCWINDOWTYPE);
    expect(types).toHaveLength(3);
    expect(types.every((t) => t.PredefinedType.value === 'SKYLIGHT')).toBe(true);
    const roofs = new Set(m.lines(WebIFC.IFCROOF).map((r) => r.expressID));
    const voids = m
      .lines(WebIFC.IFCRELVOIDSELEMENT)
      .filter((v) => roofs.has(v.RelatingBuildingElement.value));
    expect(voids).toHaveLength(4);
    const ids = new Set(Object.values(model.slabOpenings).map((o) => o.id));
    const ops = m.lines(WebIFC.IFCOPENINGELEMENT).filter((o) => ids.has(o.GlobalId.value));
    expect(ops).toHaveLength(4);
    expect(m.lines(WebIFC.IFCRELFILLSELEMENT).length).toBeGreaterThanOrEqual(4);
    m.close();
  });
});
