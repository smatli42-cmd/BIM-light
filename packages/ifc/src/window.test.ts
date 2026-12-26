import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fillSolidsWithHardware } from '@bim-light/core';
import { fixture, room } from '../../core/src/testing/fixture.ts';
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
  return { id, lines, close: () => api.CloseModel(id) };
}

describe('katalog okna-dveře 26: export oken a dveří do IFC (ověřeno knihovnou web-ifc)', () => {
  it('katalog okna-dveře 26: IfcWindow / IfcDoor s typem, výplní otvoru, lining, otevírání a Pset', () => {
    const f = fixture();
    const [left, top] = room(f);
    const [win] = f.run('window.place', { wallId: top, template: 'okno-2k', offset: 1000 });
    f.run('window.place', { wallId: left, template: 'dvere-1k', offset: 800 });
    const typeId = f.model.openings[win as string]!.fill!.typeId;
    f.run('windowType.update', { typeId, props: { fire: 'EW 30', thermal: '0,9' } });
    const m = open(exportIfc(f.model));
    const windows = m.lines(WebIFC.IFCWINDOW);
    const doors = m.lines(WebIFC.IFCDOOR);
    expect(windows).toHaveLength(1);
    expect(doors).toHaveLength(1);
    expect(windows[0].Tag.value).toBe('O1');
    expect([windows[0].OverallWidth.value, windows[0].OverallHeight.value]).toEqual([1500, 1500]);
    expect(windows[0].PartitioningType.value).toBe('DOUBLE_PANEL_VERTICAL');
    expect(doors[0].OperationType.value).toBe('SINGLE_SWING_LEFT');
    expect(m.lines(WebIFC.IFCRELFILLSELEMENT)).toHaveLength(2);
    expect(m.lines(WebIFC.IFCWINDOWTYPE)[0].Tag.value).toBe('O1');
    expect(m.lines(WebIFC.IFCDOORTYPE)).toHaveLength(1);
    expect(m.lines(WebIFC.IFCWINDOWLININGPROPERTIES)[0].LiningDepth.value).toBe(50); // rám šablon oken 50 × 50 (vzor uživatele 2026-12-10)
    const ops = m.lines(WebIFC.IFCWINDOWPANELPROPERTIES).map((p) => p.OperationType.value);
    expect(ops).toEqual(['SIDEHUNGLEFTHAND', 'TILTANDTURNRIGHTHAND']);
    const psets = m.lines(WebIFC.IFCPROPERTYSET).filter((p) => p.Name.value === 'Pset_WindowCommon');
    expect(psets.length).toBeGreaterThan(0);
    let meshes = 0;
    api.StreamAllMeshes(m.id, (mesh) => {
      const line = api.GetLine(m.id, mesh.expressID);
      if (line.type === WebIFC.IFCWINDOW && mesh.geometries.size() > 0) meshes++;
    });
    expect(meshes).toBe(1);
    m.close();
  });

  it('pokyn uživatele 2026-12-26 (kličky ve 3D) 5: IFC má kličku okna i kliku dveří ve stejném tvaru jako 3D', () => {
    const f = fixture();
    const [, top] = room(f);
    f.run('window.place', { wallId: top, template: 'okno-1k', offset: 800 });
    f.run('window.place', { wallId: top, template: 'dvere-1k', offset: 2600 });
    const drawn = Object.values(f.model.openings).flatMap((o) => {
      const parts = fillSolidsWithHardware(f.model, o);
      expect(parts.some((p) => p.role === 'hardware')).toBe(true);
      return parts.map((p) => p.mesh.length / 9);
    });
    // Každý díl je v souboru jedna síť se stejným počtem trojúhelníků.
    const sets = exportIfc(f.model)
      .split('\n')
      .filter((l) => l.includes('IFCTRIANGULATEDFACESET('))
      .map((l) => (l.match(/\(\d+,\d+,\d+\)/g) ?? []).length);
    const sorted = (l: readonly number[]) => [...l].sort((x, y) => x - y);
    expect(sorted(sets)).toEqual(sorted(drawn));
  });
});
