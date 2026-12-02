import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

describe('katalog-schodiste 38: zábradlí v IFC (ověřeno knihovnou web-ifc)', () => {
  it('katalog-schodiste 38: IfcRailing GUARDRAIL s GlobalId zábradlí, IfcRailingType se značkou, Pset_RailingCommon s výškou, tělo Brep', () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [, left = ''] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: { x: 0, y: 0 },
      railings: 'left',
    });
    const text = exportIfc(f.model);
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    const lines = (type: number) => {
      const v = api.GetLineIDsWithType(id, type);
      return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
    };
    const rails = lines(WebIFC.IFCRAILING);
    expect(rails.map((r) => [r.GlobalId.value, r.PredefinedType.value])).toEqual([[left, 'GUARDRAIL']]);
    expect(lines(WebIFC.IFCRAILINGTYPE).map((t) => [t.Name.value, t.Tag.value])).toEqual([
      ['Ocel – svislé pruty', 'Z1'],
    ]);
    const psets = lines(WebIFC.IFCPROPERTYSET).filter((p) => p.Name.value === 'Pset_RailingCommon');
    expect(psets).toHaveLength(1);
    const height = lines(WebIFC.IFCPROPERTYSINGLEVALUE).find((p) => p.Name.value === 'Height');
    expect(height?.NominalValue.value).toBe(900);
    const flat = api.GetFlatMesh(id, rails[0].expressID);
    expect(flat.geometries.size()).toBeGreaterThan(0);
    api.CloseModel(id);
  });
});
