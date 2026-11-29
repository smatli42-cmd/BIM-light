// Skupiny prvků v IFC (pravidla-interakce: Skupiny prvků 8), ověřeno knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

describe('pravidla-interakce / skupiny 8: IFC IfcGroup + IfcRelAssignsToGroup', () => {
  it('skupiny 8: každá instance je IfcGroup s názvem typu, členové v IfcRelAssignsToGroup', () => {
    const f = fixture();
    const a = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const b = f.line({ x: 0, y: 0 }, { x: 0, y: 3000 });
    const [g] = f.run('group.create', { memberIds: [a, b], name: 'Plná vazba V1' });
    f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } });
    const text = exportIfc(f.model);
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    const lines = (type: number) => {
      const v = api.GetLineIDsWithType(id, type);
      return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
    };
    const groups = lines(WebIFC.IFCGROUP);
    expect(groups.map((x) => x.Name.value)).toEqual(['Plná vazba V1', 'Plná vazba V1']);
    expect(groups.map((x) => x.GlobalId.value)).toContain(g);
    const rels = lines(WebIFC.IFCRELASSIGNSTOGROUP);
    expect(rels).toHaveLength(2);
    expect(rels.every((r) => r.RelatedObjects.length === 2)).toBe(true);
    api.CloseModel(id);
  });
});
