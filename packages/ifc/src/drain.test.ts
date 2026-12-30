// IFC: vpusti, adresa stavby a stavebník (docs/akceptace-po-kontrolach-2026-12-30.md, A14). Schéma hlídá
// tools/ifc-schema.test.mjs. Údaje jsou vymyšlené.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { buildSample, findSample, sequentialIds, slabTopAt, type Model, type Slab } from '@bim-light/core';
import { withInfoValues } from '../../core/src/project-info/info.ts';
import { aiClient } from '../../core/src/testing/ai-client.ts';
import { exportIfcReport } from './export.ts';
import { modelGlobalId } from './guid.ts';
import { structureProblems } from './outputs/structure.ts';
import { ifcReader, stepProblems } from './testing.ts';

const T = 'návrhy 12-30 / A14';
const ADDRESS = 'Smyšlená 12\nVymyšlenov';
const CLIENT = 'Jan Vzorový';

let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});

const scene = () => buildSample(findSample('odvodneni')!, sequentialIds());
/** Tatáž střecha, vpusti jen ve variantě: spád zůstane, do souboru nejdou. */
const withoutDrains = (m: Model): Model => ({
  ...m,
  drains: Object.fromEntries(
    Object.values(m.drains).map((d) => [
      d.id,
      { ...d, variant: { kind: 'variant', variantId: 'v' } as never },
    ]),
  ),
});

describe(T, () => {
  it(`${T}: ukázka Odvodnění má dvě vpusti ROOFDRAIN na svém místě, ve výšce povrchu a ve svém podlaží`, () => {
    const m = scene();
    const out = exportIfcReport(m);
    expect(out.skipped).toEqual([]);
    expect(stepProblems(out.text)).toEqual([]);
    expect(structureProblems(m, out.text, read)).toEqual([]);
    const ifc = read(out.text);
    const drains = ifc.byGlobalId(WebIFC.IFCWASTETERMINAL);
    expect(drains.size).toBe(2);
    const storeys = ifc.byGlobalId(WebIFC.IFCBUILDINGSTOREY);
    const contains = ifc.lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE) as unknown as {
      RelatedElements: { value: number }[];
      RelatingStructure: { value: number };
    }[];
    for (const d of Object.values(m.drains)) {
      const e = drains.get(modelGlobalId(d.id))!;
      expect(e.PredefinedType?.value).toBe('ROOFDRAIN');
      const dn = m.drainTypes[d.typeId!]!.diameter;
      const [x0, y0, z0, x1, y1, z1] = ifc.body(e.expressID).box;
      // Čtečka skládá kruh z úseček, střed obálky proto sedí na 2 mm.
      expect(Math.abs((x0 + x1) / 2 - d.point.x)).toBeLessThan(2);
      expect(Math.abs((y0 + y1) / 2 - d.point.y)).toBeLessThan(2);
      expect(Math.abs(x1 - x0 - dn)).toBeLessThan(3);
      expect(z1).toBeCloseTo(slabTopAt(m, m.elements[d.hostId] as Slab, d.point), 0);
      expect(z1 - z0).toBeGreaterThan(100);
      const parent = contains.filter((r) => r.RelatedElements.some((x) => x.value === e.expressID));
      expect(parent.map((r) => r.RelatingStructure.value)).toEqual([
        storeys.get(modelGlobalId(d.storeyId))!.expressID,
      ]);
    }
    const types = ifc.lines(WebIFC.IFCWASTETERMINALTYPE).map((t) => t.Name?.value);
    expect(types.sort()).toEqual(['V1', 'V2']);
    ifc.close();
  });

  it(`${T}: ostatní prvky mají stejný počet i objem, druhý export je shodný`, () => {
    const m = scene();
    const [a, b] = [exportIfcReport(m), exportIfcReport(withoutDrains(m))];
    expect(a.written - b.written).toBe(2);
    expect(exportIfcReport(JSON.parse(JSON.stringify(m)) as Model).text).toBe(a.text);
    const volumes = (text: string) => {
      const ifc = read(text);
      const kinds = [WebIFC.IFCSLAB, WebIFC.IFCWALL, WebIFC.IFCCOVERING, WebIFC.IFCOPENINGELEMENT];
      const all = kinds.flatMap((k) =>
        [...ifc.byGlobalId(k)].map(([id, e]) => [id, ifc.body(e.expressID).volume] as const),
      );
      ifc.close();
      return new Map(all);
    };
    expect(volumes(a.text)).toEqual(volumes(b.text));
    // Bez vpustí se liší jen řádky, které k nim patří.
    const count = (t: string, name: string) => t.split(`=${name}(`).length;
    for (const name of ['IFCSLAB', 'IFCWALL', 'IFCCOVERING', 'IFCMATERIAL', 'IFCOPENINGELEMENT'])
      expect(count(a.text, name), name).toBe(count(b.text, name));
  });

  it(`${T}: adresa je v budově a stavebník u projektu; prázdná pole se nezapíšou`, () => {
    const m = scene();
    const plain = exportIfcReport(m).text;
    expect(plain).not.toMatch(/IFCPOSTALADDRESS|BIMlight_ProjectInfo/);
    const spaces = { address: ' \n ', clientName: '  ' };
    const blank = { ...m, project: { ...m.project, info: { values: spaces, custom: [] } } };
    expect(exportIfcReport(blank).text).toBe(plain);

    const filled = withInfoValues(m, { address: ADDRESS, clientName: CLIENT, clientAddress: 'Jinde 1' });
    const text = exportIfcReport(filled).text;
    expect(text).not.toContain('Jinde');
    const ifc = read(text);
    const [building] = ifc.lines(WebIFC.IFCBUILDING);
    const [address] = ifc.lines(WebIFC.IFCPOSTALADDRESS);
    expect(building?.BuildingAddress?.value).toBe(address?.expressID);
    const lines = address?.AddressLines as unknown as { value: string }[];
    expect(lines.map((l) => l.value)).toEqual(ADDRESS.split('\n'));
    const prop = ifc.lines(WebIFC.IFCPROPERTYSINGLEVALUE).find((p) => p.Name?.value === 'Stavebník');
    expect(prop?.NominalValue?.value).toBe(CLIENT);
    const set = ifc
      .lines(WebIFC.IFCPROPERTYSET)
      .find((p) =>
        (p.HasProperties as unknown as { value: number }[]).some((x) => x.value === prop?.expressID),
      );
    const rel = (
      ifc.lines(WebIFC.IFCRELDEFINESBYPROPERTIES) as unknown as {
        RelatingPropertyDefinition: { value: number };
        RelatedObjects: { value: number }[];
      }[]
    ).find((r) => r.RelatingPropertyDefinition.value === set?.expressID);
    expect(rel?.RelatedObjects.map((o) => o.value)).toEqual([ifc.lines(WebIFC.IFCPROJECT)[0]?.expressID]);
    ifc.close();
  });

  it(`${T}: AI scénář „osaď vpusť a vyplň stavebníka“ – údaje jsou v souboru, po smazání ne`, () => {
    const ai = aiClient(scene());
    const first = Object.values(ai.model().drains)[0]!;
    ai.call('drain.place', { slabId: first.hostId, points: [{ x: 6000, y: 2500 }] });
    ai.call('project.setInfo', { values: { address: ADDRESS, clientName: CLIENT } });
    const text = exportIfcReport(ai.model()).text;
    expect(text.match(/=IFCWASTETERMINAL\(/g)).toHaveLength(3);
    expect(text).toContain("'BIMlight_ProjectInfo'");
    ai.call('project.setInfo', { values: { address: '', clientName: '' } });
    expect(exportIfcReport(ai.model()).text).not.toMatch(/IFCPOSTALADDRESS|BIMlight_ProjectInfo/);
  });
});
