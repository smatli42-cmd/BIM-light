import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { parapetRoof } from '../../core/src/parapet/recipe.ts';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfcReport } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

const N = 'STAV-plocha-strecha P2 7';

describe(`${N}: oplechování v IFC (ověřeno knihovnou web-ifc)`, () => {
  it(`${N}: stěna s oplechováním má IfcCovering COPING s materiálem a IfcRelCoversBldgElements`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('wall.setCoping', { wallIds: r.wallIds.slice(0, 2), coping: {} });
    const out = exportIfcReport(f.model);
    expect(out.skipped).toEqual([]);
    const id = api.OpenModel(Uint8Array.from(out.text, (ch) => ch.charCodeAt(0)));
    const lines = (type: number) => {
      const v = api.GetLineIDsWithType(id, type);
      return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
    };
    const covs = lines(WebIFC.IFCCOVERING).filter((c) => c.ObjectType?.value === 'COPING');
    // COPING je ve výčtu až v IFC4.3; soubor je IFC4 (kontrola výstupů 2026-12-29).
    expect(covs.map((c) => c.PredefinedType.value)).toEqual(['USERDEFINED', 'USERDEFINED']);
    expect(covs).toHaveLength(2);
    const rels = lines(WebIFC.IFCRELCOVERSBLDGELEMENTS);
    const walls = new Map(lines(WebIFC.IFCWALL).map((w) => [w.expressID, w.GlobalId.value]));
    expect(rels.map((x) => walls.get(x.RelatingBuildingElement.value)).sort()).toEqual(
      r.wallIds.slice(0, 2).sort(),
    );
    const matRels = lines(WebIFC.IFCRELASSOCIATESMATERIAL).filter((x) =>
      x.RelatedObjects.some((o: { value: number }) => covs.some((c) => c.expressID === o.value)),
    );
    expect(matRels).toHaveLength(2);
    expect(api.GetLine(id, matRels[0]!.RelatingMaterial.value).Name.value).toBe('Ocel');
    api.CloseModel(id);
  });
});
