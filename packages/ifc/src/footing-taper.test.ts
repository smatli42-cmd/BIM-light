// Zkosený základ, izolace základu a zemnicí pásek v IFC (návrh základů kap. 4), čtení zpět knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import {
  coverParts,
  earthStripOf,
  footingPartQuantities,
  foundation,
  loftVolume,
  type Model,
} from '@bim-light/core';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample, findSample } from '../../core/src/samples/index.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const N = 'navrh-zaklady zkosený tvar / IFC';
let open: Awaited<ReturnType<typeof ifcReader>>;
let house: Model;
beforeAll(async () => {
  open = await ifcReader();
  house = buildSample(findSample('zaklady-zkosene')!, sequentialIds());
});

describe(N, () => {
  it(`${N}: každý základ má uzavřené těleso s objemem z výkazu`, () => {
    const r = exportIfcReport(house);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.text).toContain('IFCFACETEDBREP');
    const ifc = open(r.text);
    const own = ifc.byGlobalId(WebIFC.IFCFOOTING);
    const sums = [0, 0];
    for (const s of foundation(house)) {
      const body = ifc.body(own.get(s.footing.id)!.expressID);
      const net = footingPartQuantities(s).reduce((t, p) => t + p.volume, 0);
      // Zkroucený styk v rohu s odskokem dělí oba pasy trojúhelníky: kus se smí lišit o litry, součet ne.
      expect(Math.abs(body.volume / 1e9 - net), s.footing.id).toBeLessThan(0.005);
      expect(body.open).toBe(0);
      sums[0]! += body.volume / 1e9;
      sums[1]! += net;
      expect(body.box[2]).toBeCloseTo(Math.min(...s.net.map((b) => b.z0)), 0);
      expect(body.box[5]).toBeCloseTo(Math.max(...s.net.map((b) => b.z1)), 0);
    }
    expect(sums[0]).toBeCloseTo(sums[1]!, 4);
    ifc.close();
  });

  it(`${N}: izolace je IfcCovering INSULATION u svého základu s objemem vrstvy`, () => {
    const ifc = open(exportIfcReport(house).text);
    const rel = ifc.lines(WebIFC.IFCRELCOVERSBLDGELEMENTS);
    const own = ifc.byGlobalId(WebIFC.IFCFOOTING);
    const covered = foundation(house).filter((s) => s.cover.length);
    expect(covered.length).toBeGreaterThan(0);
    for (const s of covered) {
      const mine = rel.find(
        (x) => (x.RelatingBuildingElement as { value: number }).value === own.get(s.footing.id)!.expressID,
      )!;
      const layers = mine.RelatedCoverings as unknown as { value: number }[];
      expect(layers).toHaveLength(coverParts(s.type).length);
      const volume = layers.reduce((t, l) => t + ifc.body(l.value).volume, 0);
      expect(volume / 1e9).toBeCloseTo(s.cover.reduce((t, b) => t + loftVolume(b), 0) / 1e9, 3);
    }
    // Zapsaná plocha izolace × tloušťka její vrstvy = objem tělesa.
    const all = ifc.lines(WebIFC.IFCCOVERING).filter((c) => c.PredefinedType?.value === 'INSULATION');
    const areas = ifc
      .lines(WebIFC.IFCQUANTITYAREA)
      .filter((q) => q.Name?.value === 'NetArea')
      .map((q) => (q.AreaValue as unknown as { value: number }).value * 1e6);
    expect(areas).toHaveLength(all.length);
    const thick = covered.flatMap((s) => (s.type.cover ?? []).map((c) => c.thickness));
    for (const [i, c] of all.entries()) {
      const mean = ifc.body(c.expressID).volume / areas[i]!;
      expect(Math.min(...thick.map((t) => Math.abs(t - mean)))).toBeLessThan(0.1);
    }
    ifc.close();
  });

  it(`${N}: zemnicí pásek je vodič v ose pasu 50 mm nad základovou spárou`, () => {
    const ifc = open(exportIfcReport(house).text);
    const strips = foundation(house).filter((s) => earthStripOf(house, s));
    const own = ifc.lines(WebIFC.IFCCABLESEGMENT);
    expect(strips.length).toBeGreaterThan(0);
    expect(own).toHaveLength(strips.length);
    for (const [i, s] of strips.entries()) {
      expect(own[i]!.PredefinedType?.value).toBe('CONDUCTORSEGMENT');
      const { strip, length } = earthStripOf(house, s)!;
      const box = ifc.body(own[i]!.expressID).box;
      expect(box[2]).toBeCloseTo(Math.min(...s.segments.map((x) => x.bottom)) + strip.cover, 0);
      expect(Math.max(box[3] - box[0], box[4] - box[1])).toBeCloseTo(length * 1000, 0);
    }
    ifc.close();
  });
});
