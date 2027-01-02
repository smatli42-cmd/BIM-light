// Kaslík na trám v IFC (navrh-rovny-podhled.md): prvek, skladba, výměry a tělesa přečtená zpátky knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { boxBodies } from '../../core/src/beam-box/bodies.ts';
import { solvedBoxes } from '../../core/src/beam-box/solve.ts';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { meshVolume } from '../../core/src/mesh/check.ts';
import { buildSample } from '../../core/src/samples/build.ts';
import {
  BEAM_BOX_SCENE,
  BEAM_BOX_SLOPE_SCENE,
  BEAM_BOX_PARTS_SCENE,
  BEAM_BOX_WIDTH_SCENE,
} from '../../core/src/samples/scenes-kaslik.ts';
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

  it('navrh-podkrovi-detaily 2 / různá šířka: jeden prvek s oběma šířkami v názvu a objemem svých těles', () => {
    const m = buildSample(BEAM_BOX_WIDTH_SCENE, sequentialIds());
    const { text, skipped } = exportIfcReport(m);
    expect(skipped).toEqual([]);
    const file = read(text);
    const lines = file.lines(WebIFC.IFCCOVERING).filter((l) => l.PredefinedType?.value === 'MOLDING');
    expect(lines).toHaveLength(2);
    for (const b of solvedBoxes(m)) {
      const line = lines.find((l) => l.GlobalId?.value === b.box.id);
      expect(line?.Name?.value).toMatch(/šířka \d+ \/ \d+$/);
      const want = boxBodies(m, b).reduce((a, x) => a + meshVolume(x.mesh), 0);
      expect(file.body(Number(line?.expressID)).volume / want).toBeCloseTo(1, 2);
    }
  });

  it('STAV-kaslik / dvě ruční šířky 1: název s oběma šířkami a objem podle nich', () => {
    const m = buildSample(BEAM_BOX_PARTS_SCENE, sequentialIds());
    const file = read(exportIfcReport(m).text);
    const [line] = file.lines(WebIFC.IFCCOVERING).filter((l) => l.PredefinedType?.value === 'MOLDING');
    expect(line?.Name?.value).toBe('Kaslík na trám, šířka 256 / 437');
    const want = solvedBoxes(m)
      .flatMap((b) => boxBodies(m, b))
      .reduce((a, x) => a + meshVolume(x.mesh), 0);
    expect(file.body(Number(line?.expressID)).volume / want).toBeCloseTo(1, 2);
  });

  it('zkouška podkroví 31. 12. / šikmina až k čelu: objem kaslíku v IFC je objem jeho těles', () => {
    const m = buildSample(BEAM_BOX_SLOPE_SCENE, sequentialIds());
    const { text, skipped } = exportIfcReport(m);
    expect(skipped).toEqual([]);
    const file = read(text);
    const lines = file.lines(WebIFC.IFCCOVERING).filter((l) => l.PredefinedType?.value === 'MOLDING');
    for (const b of solvedBoxes(m)) {
      const line = lines.find((l) => l.GlobalId?.value === b.box.id);
      const want = boxBodies(m, b).reduce((a, x) => a + meshVolume(x.mesh), 0);
      expect(file.body(Number(line?.expressID)).volume / want).toBeCloseTo(1, 2);
    }
    // Schod místo čela až ke stropu: druhý kaslík má menší objem.
    const [ceiling, slope] = solvedBoxes(m).map((b) =>
      boxBodies(m, b).reduce((a, x) => a + (x.fill ? 0 : meshVolume(x.mesh)), 0),
    );
    expect(slope).toBeLessThan((ceiling ?? 0) * 0.85);
  });
});
