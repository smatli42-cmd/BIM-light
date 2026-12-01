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

  it('strop-strecha: výkaz desek – plocha podhledu po napojení, bez otvoru půdních schodů, objem bez otvoru', () => {
    const m = buildSample(findSample('strop-strecha')!, sequentialIds());
    const t = computeSchedule(m, m.schedules[SLABS_SCHEDULE.id]!);
    const row = t.rows.find((r) => r.kind === 'item' && r.cells['mark'] === 'S1')!.cells;
    // Spodní líc 10 m × (5994,2 − 2005,8) mm = 39,88 m²; otvor 1,2 × 0,7 = 0,84 m².
    expect(row['area']).toBeCloseTo(39.88, 1);
    expect(row['netArea']).toBeCloseTo(39.04, 1);
    // Objem vrstev 13 + 1 + 200 mm po pokosu (šířka roste s výškou) minus otvor 0,84 m² × 0,214 m.
    const full = 10 * 0.214 * ((5994.2 - 2005.8 + 6082.8 - 1917.2) / 2 / 1000);
    expect(row['volume'] as number).toBeCloseTo(full - 0.84 * 0.214, 1);
  });
});
