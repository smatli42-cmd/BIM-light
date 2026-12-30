// Pokyn uživatele 2026-12-01: typ Strop podkroví v projektu (migrace 62 → 63) a výkaz napojeného stropu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { SLABS_SCHEDULE } from '../schedule/defaults.ts';
import type { Slab } from '../slab/types.ts';
import { CEILING_TYPE_ID, projectV62toV63 } from './library.ts';
import { ceilingLayers, ceilingMeasures } from './solids.ts';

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

  it('strop-strecha: šachta uvnitř stropu (ostrov) ubere plochu podhledu i objem všech vrstev', () => {
    const m = buildSample(findSample('strop-strecha')!, sequentialIds());
    const slab = Object.values(m.elements).find(
      (e): e is Slab => e.category === 'slab' && ceilingMeasures(m, e) !== null,
    )!;
    const [xs, ys] = [slab.outline.map((p) => p.x), slab.outline.map((p) => p.y)];
    const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
    const [x, y] = [mid(xs), mid(ys)];
    const hole = [vec(x, y), vec(x + 1000, y), vec(x + 1000, y + 500), vec(x, y + 500)];
    const cut = { ...slab, holes: [hole] };
    const [full, less] = [ceilingMeasures(m, slab)!, ceilingMeasures(m, cut)!];
    const thick = ceilingLayers(m, slab).reduce((t, l) => {
      const zs = l.solids.flatMap((b) => [...b.bottom, ...b.top].map((p) => p.z));
      return t + Math.max(...zs) - Math.min(...zs);
    }, 0);
    expect((full.area - less.area) / 1e6).toBeCloseTo(0.5, 6);
    expect((full.volume - less.volume) / 1e9).toBeCloseTo((0.5 * thick) / 1000, 6);
  });
});
