import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { roomDaylightQuery } from '../queries/room-daylight.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import type { Sample } from '../samples/types.ts';

const N = 'navrh-stresni-okna E4 (osvětlení 1/10 podlahy)';

interface Row {
  wallGlass: number;
  roofGlass: number;
  floorArea: number;
  ratio: number;
  low: boolean;
}

describe(N, () => {
  it(`${N}: podkroví ukázky – sklo 4 střešních oken, podíl pod 1/10 = varování`, () => {
    const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
    const storeyId = Object.keys(m.storeys)[0] as string;
    const r = ed.execute('room.create', { storeyId, point: { x: 5000, y: 4000 }, name: 'Podkroví' });
    expect(r.ok).toBe(true);
    const [row] = roomDaylightQuery.run(ed.model, { storeyId }) as Row[];
    expect(row?.wallGlass).toBe(0);
    // Sklo je menší než rámy (0,78·1,18·2 + 1,14·1,18 + 0,55·0,78 ≈ 3,63 m²), ale nenulové.
    expect(row?.roofGlass).toBeGreaterThan(1.5);
    expect(row?.roofGlass).toBeLessThan(3.63);
    expect(row?.low).toBe(true);
    expect(row?.ratio).toBeCloseTo((row?.roofGlass ?? 0) / (row?.floorArea ?? 1), 2);
  });

  it(`${N}: ukázkový dům – okna ve stěnách se započtou místnostem, které ohraničují`, () => {
    const m = buildSample(findSample('dum') as Sample, sequentialIds());
    const rows = roomDaylightQuery.run(m, {}) as Row[];
    expect(rows.some((x) => x.wallGlass > 0)).toBe(true);
    // Staví celý dům: samotný ~10 s, při souběžných bězích přes 20 s (stejně jako samples-draw-<k>.test.ts).
  }, 60_000);
});
