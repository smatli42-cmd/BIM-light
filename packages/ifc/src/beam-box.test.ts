// Kaslík na trám v IFC (navrh-rovny-podhled.md): prvek, skladba, výměry a tělesa přečtená zpátky knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { solvedBoxes } from '../../core/src/beam-box/solve.ts';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample } from '../../core/src/samples/build.ts';
import { BEAM_BOX_SCENE } from '../../core/src/samples/scenes-kaslik.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});

describe('navrh-rovny-podhled / kaslík na trám v IFC', () => {
  it('oba kaslíky jsou IfcCovering MOLDING v podlaží, s tělesy vrstev, skladbou a délkou', () => {
    const m = buildSample(BEAM_BOX_SCENE, sequentialIds());
    const { text, skipped } = exportIfcReport(m);
    expect(skipped).toEqual([]);
    expect(stepProblems(text)).toEqual([]);
    const file = read(text);
    const own = file.lines(WebIFC.IFCCOVERING).filter((l) => l.PredefinedType?.value === 'MOLDING');
    expect(own.map((l) => l.Name?.value)).toContain('Kaslík na trám, šířka 308');
    expect(own).toHaveLength(2);
    const held = file
      .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
      .flatMap((r) => (r.RelatedElements as unknown as { value: number }[]).map((x) => x.value));
    for (const l of own) {
      expect(held).toContain(l.expressID);
      expect(l.Representation).toBeTruthy();
    }
    const parts = file.lines(WebIFC.IFCMATERIALCONSTITUENT).map((l) => l.Name?.value);
    expect(new Set(parts).size).toBeGreaterThanOrEqual(3);
    const lengths = file.lines(WebIFC.IFCQUANTITYLENGTH).map((l) => l.LengthValue?.value);
    for (const b of solvedBoxes(m))
      expect(lengths).toContain(Math.round(b.spans.reduce((a, p) => a + p.s1 - p.s0, 0)));
  });
});
