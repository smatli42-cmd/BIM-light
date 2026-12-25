// Prostupy a odskoky pasu v IFC (návrh základů kap. 4, etapa Z3), čtení zpět knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { totalQuantities, foundation, footingPartQuantities, type Model } from '@bim-light/core';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample, findSample } from '../../core/src/samples/index.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const N = 'navrh-zaklady Z3/IFC';
let open: Awaited<ReturnType<typeof ifcReader>>;
let house: Model;
beforeAll(async () => {
  open = await ifcReader();
  house = buildSample(findSample('zaklady-odskoky')!, sequentialIds());
});
const ref = (v: unknown) => (v as { value: number }).value;

describe(`${N}: prostupy a odskoky`, () => {
  it(`${N}: prostup je IfcOpeningElement ve svém pasu a vyřízne z něj přesně svůj objem`, () => {
    const r = exportIfcReport(house);
    expect(stepProblems(r.text)).toEqual([]);
    const ifc = open(r.text);
    const footings = ifc.byGlobalId(WebIFC.IFCFOOTING);
    const holes = ifc.byGlobalId(WebIFC.IFCOPENINGELEMENT);
    const voids = ifc.lines(WebIFC.IFCRELVOIDSELEMENT);
    for (const s of foundation(house).filter((x) => x.openings.length)) {
      const f = footings.get(s.footing.id)!;
      for (const o of s.openings) {
        const h = holes.get(o.opening.id)!;
        expect(h.PredefinedType?.value).toBe('OPENING');
        const rel = voids.find((v) => ref(v.RelatedOpeningElement) === h.expressID)!;
        expect(ref(rel.RelatingBuildingElement)).toBe(f.expressID);
      }
      const net = footingPartQuantities(s).reduce((t, p) => t + p.volume, 0);
      const body = ifc.body(f.expressID);
      expect(body.volume / 1e9).toBeCloseTo(net, 3);
    }
    ifc.close();
  });

  it(`${N}: pas s odskoky sahá od nejnižší spáry a tělesa mají objem z výkazu`, () => {
    const ifc = open(exportIfcReport(house).text);
    const east = foundation(house).find((s) => s.segments.length === 3)!;
    const body = ifc.body(ifc.byGlobalId(WebIFC.IFCFOOTING).get(east.footing.id)!.expressID);
    expect([Math.round(body.box[2]), Math.round(body.box[5])]).toEqual([-2300, -300]);
    const q = totalQuantities([east]);
    expect(body.volume / 1e9).toBeCloseTo(q.concrete + q.formwork * 0.3, 3);
    ifc.close();
  });
});
