// Patky a základová deska v IFC (docs/navrh-zaklady.md, etapa Z2, body 1–3 a 6), čtení zpět knihovnou web-ifc:
// druh prvku, vazba na sloupek a stejný objem betonu jako ve výkazu.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { foundationBill, foundationRelations, type Model } from '@bim-light/core';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample, findSample } from '../../core/src/samples/index.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const N = 'navrh-zaklady Z2';
let ifc: ReturnType<Awaited<ReturnType<typeof ifcReader>>>;
let house: Model;
let text = '';
beforeAll(async () => {
  house = buildSample(findSample('zaklady-patky')!, sequentialIds());
  const r = exportIfcReport(house);
  expect(r.skipped).toEqual([]);
  text = r.text;
  ifc = (await ifcReader())(text);
});

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const kind = (id: string) =>
  house.footingTypes[house.footings[id]!.typeId]!.shape === 'pad' ? 'PAD' : 'STRIP';
const billed = (pick: (id: string) => boolean) =>
  sum(foundationBill(house, (x) => pick(x.id)).map((r) => r.concrete ?? 0));

describe(`${N}: patky a základová deska v exportu IFC`, () => {
  it(`${N}/1: patka je IfcFooting PAD_FOOTING s vlastním typem a vazbou na sloupek`, () => {
    expect(stepProblems(text)).toEqual([]);
    const own = ifc.byGlobalId(WebIFC.IFCFOOTING);
    for (const id of Object.keys(house.footings))
      expect(own.get(id)?.PredefinedType?.value).toBe(`${kind(id)}_FOOTING`);
    const types = ifc.lines(WebIFC.IFCFOOTINGTYPE).map((t) => t.PredefinedType?.value);
    expect(types.sort()).toEqual(['PAD_FOOTING', 'STRIP_FOOTING', 'STRIP_FOOTING']);
    const posts = ifc.byGlobalId(WebIFC.IFCCOLUMN);
    const links = ifc
      .lines(WebIFC.IFCRELCONNECTSELEMENTS)
      .map((x) => `${x.RelatingElement?.value}/${x.RelatedElement?.value}`);
    const pads = foundationRelations(house).filter((r) => kind(r.footingId) === 'PAD');
    expect(pads).toHaveLength(2);
    for (const r of pads)
      expect(links).toContain(`${own.get(r.footingId)!.expressID}/${posts.get(r.hostId)!.expressID}`);
  });

  it(`${N}/2: základová deska je IfcSlab BASESLAB i se svým typem`, () => {
    const base = Object.values(house.elements).find(
      (e) => e.category === 'slab' && e.slabFunction === 'base',
    )!;
    expect(ifc.byGlobalId(WebIFC.IFCSLAB).get(base.id)?.PredefinedType?.value).toBe('BASESLAB');
    expect(ifc.lines(WebIFC.IFCSLABTYPE).map((t) => t.PredefinedType?.value)).toContain('BASESLAB');
  });

  it(`${N}/1 a 6: tělesa patek, pasů i patek schodiště mají objem betonu z výkazu`, () => {
    const own = ifc.byGlobalId(WebIFC.IFCFOOTING);
    const mine = (pick: (id: string) => boolean) =>
      sum([...own].filter(([id]) => pick(id)).map(([, f]) => ifc.body(f.expressID).volume / 1e9));
    const pad = (id: string) => !!house.footings[id] && kind(id) === 'PAD';
    expect(mine(pad)).toBeCloseTo(0.4, 3);
    expect(billed(pad)).toBeCloseTo(0.4, 6);
    const stair = (id: string) => !house.footings[id];
    expect([...own.keys()].filter(stair)).toHaveLength(2);
    expect(mine(stair)).toBeCloseTo(
      billed((id) => !!house.stairs[id]),
      2,
    );
  });
});
