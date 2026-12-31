// Pokyn uživatele 2026-12-01: strop podkroví napojený na střechu v IFC (scéna strop-strecha, web-ifc).
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { exportIfc } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

describe('pokyn uživatele 2026-12-01 / strop-strecha: napojený strop v IFC', () => {
  it('strop-strecha: strop = IfcSlab FLOOR s tělem po vrstvách (Brep) a otvorem, roviny střechy po vrstvách', () => {
    const m = buildSample(findSample('strop-strecha')!, sequentialIds());
    const slab = Object.values(m.elements).find((e) => e.category === 'slab')!;
    const text = exportIfc(m);
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    const lines = (type: number) => {
      const v = api.GetLineIDsWithType(id, type);
      return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
    };
    const ceiling = lines(WebIFC.IFCSLAB).find((s) => s.GlobalId.value === slab.id);
    expect(ceiling.PredefinedType.value).toBe('FLOOR');
    const shape = api.GetLine(id, ceiling.Representation.value);
    const rep = api.GetLine(id, shape.Representations[0].value);
    expect(rep.RepresentationType.value).toBe('Brep');
    expect(rep.Items).toHaveLength(3);
    const planes = lines(WebIFC.IFCSLAB).filter((s) => s.PredefinedType.value === 'ROOF');
    for (const p of planes) {
      const r = api.GetLine(id, api.GetLine(id, p.Representation.value).Representations[0].value);
      // 7 vrstev + krokve v přesahu (navrh-presah-krokve: okap a 2 krajní krokve štítu). Krajní krokev leží mimo
      // strop, jde až k hřebeni a v pokosu se stropem se dělí na dva díly (nálezy z praxe 30. 12. 2026).
      expect(r.Items).toHaveLength(12);
      expect(api.GetFlatMesh(id, p.expressID).geometries.size()).toBeGreaterThan(0);
    }
    // Otvor pro půdní schody: IfcOpeningElement vyřízne strop (IfcRelVoidsElement), tělo stropu má v otvoru díru.
    const voids = lines(WebIFC.IFCRELVOIDSELEMENT).filter(
      (v) => v.RelatingBuildingElement.value === ceiling.expressID,
    );
    expect(voids).toHaveLength(1);
    const opening = api.GetLine(id, voids[0].RelatedOpeningElement.value);
    expect(opening.type).toBe(WebIFC.IFCOPENINGELEMENT);
    api.CloseModel(id);
  });
});
