// Etapa T6 (docs/navrh-3d-tvary.md 5.4): nábytek v IFC ve skupinách, ve variantě a v poškozeném souboru.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { buildSample, findSample, sequentialIds, type Model } from '@bim-light/core';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const T = 'navrh-3d-tvary T6';
let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});
const refs = (v: unknown) => (v as { value: number }[]).map((x) => x.value);

/** Řada tří skříněk s deskou jako sestava ve skupině „Kuchyňka“. */
function grouped() {
  const f = fixture();
  const row = [0, 600, 1200].map(
    (x) =>
      f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: { x, y: 0 }, width: 600, height: 870, depth: 560, plinth: 100 },
      })[0] as string,
  );
  const [assembly] = f.run('assembly.create', { memberIds: row, name: 'Linka' }) as [string];
  const [worktop] = f.run('worktop.create', { cabinetIds: row }) as [string];
  const [chair] = f.run('item.place', {
    template: 'chair',
    storeyId: f.storeyId,
    point: { x: 0, y: -2000 },
  }) as [string];
  const [group] = f.run('group.create', { memberIds: [assembly, chair], name: 'Kuchyňka' }) as [string];
  return { f, row, assembly, worktop, chair, group };
}
const ids = (m: Model) => {
  const r = exportIfcReport(m);
  const f = read(r.text);
  const all = [...f.byGlobalId(WebIFC.IFCFURNITURE), ...f.byGlobalId(WebIFC.IFCELEMENTASSEMBLY)];
  const byLine = new Map(all.map(([id, l]) => [l.expressID, id]));
  const members = f
    .lines(WebIFC.IFCRELASSIGNSTOGROUP)
    .flatMap((l) => refs(l.RelatedObjects).map((x) => byLine.get(x)));
  const parts = f
    .lines(WebIFC.IFCRELAGGREGATES)
    .flatMap((l) => refs(l.RelatedObjects).flatMap((x) => byLine.get(x) ?? []));
  f.close();
  expect(stepProblems(r.text)).toEqual([]);
  return { ...r, written: new Set(all.map(([id]) => id)), members: new Set(members), parts: new Set(parts) };
};

describe(`${T} 4: nábytek ve skupinách a variantách`, () => {
  it(`${T} 4: skupina obsahuje sestavu jako celek i volný kus`, () => {
    const g = grouped();
    const r = ids(g.f.model);
    expect(r.members.has(g.assembly)).toBe(true);
    expect(r.members.has(g.chair)).toBe(true);
    expect(r.parts).toEqual(new Set([...g.row, g.worktop]));
  });

  it(`${T} 4: kus vyloučený ze skupiny v IFC není, zbytek sestavy ano`, () => {
    const g = grouped();
    g.f.run('group.exclude', { groupId: g.group, memberIds: [g.chair] });
    const r = ids(g.f.model);
    expect(r.written.has(g.chair)).toBe(false);
    expect(r.written.has(g.assembly)).toBe(true);
    expect(r.skipped).toEqual([]);
  });

  it(`${T} 4: nábytek ve variantě se nezapíše, sestava ve variantě také ne`, () => {
    const g = grouped();
    const variant = { kind: 'variant', setId: 's', variantId: 'v' } as const;
    const m = g.f.model;
    const flip = <X extends object>(rec: Readonly<Record<string, X>>) =>
      Object.fromEntries(Object.entries(rec).map(([k, x]) => [k, { ...x, variant }]));
    const r = ids({
      ...m,
      items: flip(m.items),
      cabinets: flip(m.cabinets),
      worktops: flip(m.worktops),
      furnitureAssemblies: flip(m.furnitureAssemblies),
    } as unknown as Model);
    expect(r.written.size).toBe(0);
  });

  it(`${T} 5: poškozená skříň nebo neznámá funkce typu export nezastaví`, () => {
    const g = grouped();
    const m = g.f.model;
    const [bad] = g.row as [string];
    const type = m.items[g.chair]!.typeId;
    const r = ids({
      ...m,
      cabinets: { ...m.cabinets, [bad]: { ...m.cabinets[bad], boards: null } },
      itemTypes: { ...m.itemTypes, [type]: { ...m.itemTypes[type], function: 'neznama' } },
    } as unknown as Model);
    expect(r.skipped.map((s) => s.id)).toEqual(expect.arrayContaining([bad, g.chair]));
    expect(r.written.has(g.row[1] as string)).toBe(true);
  });

  it(`${T}: celý ukázkový dům má počty atributů podle schématu IFC4`, () => {
    expect(stepProblems(exportIfcReport(buildSample(findSample('dum')!, sequentialIds())).text)).toEqual([]);
  });
});
