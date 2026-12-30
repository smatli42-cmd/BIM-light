// AI scénář výkazy střech (docs/akceptace-po-kontrolach-2026-12-30.md, A11 a A12) – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import { must } from './scenario-helpers.ts';

interface Table {
  rows: { kind: string; cells: Record<string, unknown> }[];
}
const open = (key: string) => aiClient(buildSample(must(findSample(key)), sequentialIds()));

describe('AI scénář: výkazy střech', () => {
  it('návrhy 12-30 / A11: „kolik m² tašek mám objednat?“', () => {
    const ai = open('vikyr-siroky');
    const sources =
      ai.call<{ source: string; fields: { key: string; label: string }[] }[]>('schedule.fields');
    const field = must(
      sources.find((s) => s.source === 'roof-planes')?.fields.find((x) => x.key === 'covering'),
    );
    expect(field.label).toBe('Plocha krytiny');
    const made = ai.call<string[]>('schedule.create', {
      source: 'roof-planes',
      name: 'Krytina',
      fields: ['mark', 'plane', 'area', field.key],
    });
    const { rows } = ai.call<Table>('schedule.table', { scheduleId: must(made[0]) });
    expect(rows.find((r) => r.cells['area'] === 118.99)?.cells['covering']).toBe(107.46);
    const total = must(rows.find((r) => r.kind === 'total')).cells;
    expect(Number(total['covering'])).toBeLessThan(Number(total['area']));
  });

  it('návrhy 12-30 / A12: „kolik metrů oplechování má atika?“', () => {
    const ai = open('atika');
    const made = ai.call<string[]>('schedule.create', {
      source: 'roof-lines',
      name: 'Oplechování',
      groupBy: ['kind', 'element'],
      itemize: false,
    });
    const { rows } = ai.call<Table>('schedule.table', { scheduleId: must(made[0]) });
    const row = must(rows.find((r) => r.cells['element'] === 'Oplechování atiky')).cells;
    expect(row).toMatchObject({ kind: 'atika', count: 4, length: 40 });
  });
});
