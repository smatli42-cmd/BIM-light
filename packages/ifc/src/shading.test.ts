import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { shadingSetup } from '../../core/src/testing/shading-fixture.ts';
import { exportIfc } from './export.ts';

const T = 'návrh venkovních žaluzií / IFC';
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

describe(T, () => {
  it(`${T}: žaluzie = IfcShadingDevice JALOUSIE, roleta SHUTTER, screen USERDEFINED; v podlaží a s tělem`, () => {
    const s = shadingSetup();
    for (const [kind, want] of [
      ['Z-90', 'JALOUSIE'],
      ['roller', 'SHUTTER'],
      ['screen', 'USERDEFINED'],
    ] as const) {
      s.shade({ kind, drawn: 30 });
      const m = open(exportIfc(s.f.model));
      const all = m.lines(WebIFC.IFCSHADINGDEVICE);
      expect(all.map((d) => d.PredefinedType.value)).toEqual([want]);
      const psets = m.lines(WebIFC.IFCPROPERTYSET).map((p) => p.Name.value);
      expect(psets).toContain('Pset_ShadingDeviceCommon');
      let meshes = 0;
      api.StreamAllMeshes(m.id, (mesh) => {
        if (api.GetLine(m.id, mesh.expressID).type === WebIFC.IFCSHADINGDEVICE)
          meshes += mesh.geometries.size();
      });
      expect(meshes).toBeGreaterThan(3);
      const inside = m
        .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
        .flatMap((r) => r.RelatedElements.map((x: { value: number }) => x.value));
      expect(inside).toContain(all[0].expressID);
      m.close();
    }
  });

  it(`${T}: kastlík je další výřez ve stěně; přiznaný a okno bez stínění ho nemají`, () => {
    const s = shadingSetup();
    const cuts = () => {
      const m = open(exportIfc(s.f.model));
      const names = m.lines(WebIFC.IFCOPENINGELEMENT).map((o) => o.Name.value);
      m.close();
      return names.sort();
    };
    expect(cuts()).toEqual(['Otvor']);
    s.shade({ kind: 'Z-90' });
    expect(cuts()).toEqual(['Kastlík stínění', 'Otvor']);
    s.shade({ mount: 'exposed' });
    expect(cuts()).toEqual(['Otvor']);
  });
});
