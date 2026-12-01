// Pokyn uživatele 2026-12-01: typ Strop podkroví v projektu (migrace 62 → 63) a výkaz napojeného stropu.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { SLABS_SCHEDULE } from '../schedule/defaults.ts';
import { CEILING_TYPE_ID, projectV62toV63 } from './library.ts';

describe('pokyn uživatele 2026-12-01 / typ Strop podkroví a výkaz', () => {
  it('strop-strecha: nový projekt má typ S1, migrace 62 → 63 ho doplní, opakovaně stejný výsledek', () => {
    const m = createEmptyProject(sequentialIds());
    expect(m.slabTypes[CEILING_TYPE_ID]?.slabFunction).toBe('ceiling');
    const { [CEILING_TYPE_ID]: _t, ...rest } = m.slabTypes;
    const old = { ...m, slabTypes: rest } as unknown as Record<string, unknown>;
    const once = projectV62toV63(old);
    expect((once['slabTypes'] as Record<string, unknown>)[CEILING_TYPE_ID]).toBeTruthy();
    expect(projectV62toV63(once)).toBe(once);
  });

  it('strop-strecha: výkaz desek – plocha podhledu po napojení, objem po pokosu', () => {
    const m = buildSample(findSample('strop-strecha')!, sequentialIds());
    const t = computeSchedule(m, m.schedules[SLABS_SCHEDULE.id]!);
    const row = t.rows.find((r) => r.kind === 'item' && r.cells['mark'] === 'S1')!.cells;
    // Spodní líc 10 m × (5994,2 − 2005,8) mm = 39,88 m².
    expect(row['area']).toBeCloseTo(39.88, 1);
    // Objem: vrstvy 13 + 1 + 200 mm, šířka roste s výškou (pokos) – mezi 10 × 3,99 a 10 × 4,17 m × 0,214 m.
    expect(row['volume'] as number).toBeGreaterThan(8.5);
    expect(row['volume'] as number).toBeLessThan(8.95);
  });
});
