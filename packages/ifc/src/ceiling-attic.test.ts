// Podhled v podkroví v IFC (návrh podhledů P10): šikminy a kolínka jsou části podhledu, tělesa čte zpátky web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample } from '../../core/src/samples/build.ts';
import { CEILING_ATTIC } from '../../core/src/samples/scenes-podhledy-podkrovi.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});

describe('navrh-podhledy P10: IFC podkroví', () => {
  it('navrh-podhledy P10 / 7: šikminy jsou uzavřená tělesa ve sklonu, nic se nevynechá', () => {
    const { text, skipped } = exportIfcReport(buildSample(CEILING_ATTIC, sequentialIds()));
    expect(skipped).toEqual([]);
    expect(stepProblems(text)).toEqual([]);
    const f = read(text);
    const own = (part: string) =>
      f.lines(WebIFC.IFCCOVERING).filter((l) => String(l['Name']?.value).endsWith(part));
    const slopes = own('šikmina').map((l) => f.body(l.expressID));
    expect(slopes).toHaveLength(3);
    // Kolínko mají jen pokoje bez předstěny, u předstěny ho nese stěna.
    const knees = own('kolínko').map((l) => f.body(l.expressID));
    expect(knees).toHaveLength(2);
    expect([...slopes, ...knees].map((b) => b.open)).toEqual([0, 0, 0, 0, 0]);
    expect(knees.map((b) => Math.round(b.box[5]))).toEqual([900, 900]);
    // Pod kleštinami: dvě šikminy 4 m × 2,49 m, deska 12,5 mm.
    expect((slopes[1]?.volume ?? 0) / 12.5 / 1e6).toBeCloseTo(19.91, 0);
    f.close();
  });
});
