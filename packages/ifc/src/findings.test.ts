// Nálezy fronty v exportu IFC (48-2, 48-3, 49-1, 49-2), ověřeno knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture, room } from '../../core/src/testing/fixture.ts';
import {
  allRailings,
  allRoofs,
  allSlabs,
  allStairs,
  buildSample,
  findSample,
  sequentialIds,
} from '@bim-light/core';
import { exportIfc, exportIfcReport } from './export.ts';
import { str } from './step.ts';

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
  const line = (ref: { value: number }) => api.GetLine(id, ref.value);
  return { lines, line, close: () => api.CloseModel(id) };
}

describe('fronta 49-1: IsExternal oken a dveří jde z modelu', () => {
  it('fronta 49-1: dveře ve vnější stěně jsou vnější, okno ve vnitřní stěně vnitřní', () => {
    const f = fixture();
    const [left, top] = room(f);
    f.run('wall.setType', { wallIds: [left], typeId: f.type('Obvodová zateplená 465') });
    f.run('window.place', { wallId: left, template: 'dvere-1k', offset: 800 });
    f.run('window.place', { wallId: top, template: 'okno-2k', offset: 1000 });
    const m = open(exportIfc(f.model));
    const external = (cls: number) => {
      const fill = m.lines(WebIFC.IFCRELFILLSELEMENT).map((r) => m.line(r.RelatedBuildingElement));
      expect(fill.length).toBe(2);
      const rel = m
        .lines(WebIFC.IFCRELDEFINESBYPROPERTIES)
        .find((r) => r.RelatedObjects.some((o: { value: number }) => m.line(o).type === cls))!;
      const props = m.line(rel.RelatingPropertyDefinition).HasProperties.map(m.line);
      return props.find((p: { Name: { value: string } }) => p.Name.value === 'IsExternal').NominalValue.value;
    };
    expect([external(WebIFC.IFCDOOR), external(WebIFC.IFCWINDOW)]).toEqual([true, false]);
    m.close();
  });
});

describe('fronta 48-2: do skupin IFC patří i okna, dveře, otvory a místnosti', () => {
  it('fronta 48-2: okno a otvor ve stěně skupiny jsou v IfcRelAssignsToGroup, místnost také', () => {
    const f = fixture();
    const [left, top, right, bottom] = room(f);
    f.run('window.place', { wallId: top, template: 'okno-2k', offset: 1000 });
    f.run('opening.create', { wallId: left, offset: 1000, width: 900 });
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: { x: 2000, y: 1500 } });
    f.run('group.create', { memberIds: [left, top, right, bottom, r], name: 'Buňka' });
    const m = open(exportIfc(f.model));
    const rel = m.lines(WebIFC.IFCRELASSIGNSTOGROUP)[0]!;
    const types = rel.RelatedObjects.map((o: { value: number }) => m.line(o).type);
    expect(types).toContain(WebIFC.IFCWINDOW);
    expect(types).toContain(WebIFC.IFCOPENINGELEMENT);
    expect(types).toContain(WebIFC.IFCSPACE);
    expect(types).toHaveLength(7);
    m.close();
  });
});

describe('fronta 48-3: znaky mimo BMP v textu STEP', () => {
  it('fronta 48-3: emoji jde jako \\X4\\, české písmeno jako \\X2\\', () => {
    expect(str('č😀').raw).toBe("'\\X2\\010D\\X0\\\\X4\\0001F600\\X0\\'");
  });
});

describe('fronta 49-2: prvek bez podlaží se nevynechá potichu', () => {
  it('fronta 49-2: deska, střecha, zábradlí i schodiště jsou mezi vynechanými s důvodem', () => {
    const house = buildSample(findSample('dum')!, sequentialIds());
    const cases = [
      ['slabs', allSlabs(house)],
      ['roofs', allRoofs(house)],
      ['railings', allRailings(house)],
      ['stairs', allStairs(house)],
    ] as const;
    for (const [part, list] of cases) {
      const el = list.find((x) => x.variant.kind === 'main')!;
      const bad = JSON.parse(JSON.stringify(house));
      const hit = Object.values(bad).find(
        (v) => v && typeof v === 'object' && el.id in (v as object),
      ) as Record<string, { storeyId: string }>;
      hit[el.id]!.storeyId = 'neni';
      const skip = exportIfcReport(bad).skipped.find((s) => s.id === el.id);
      expect(skip?.reason, part).toContain('neni');
    }
  });
});
