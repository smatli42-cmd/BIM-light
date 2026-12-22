// Scéna oznaceni-druhu (STAV-interier „Označení po druzích“): označení, popisky a výpis podle popisu scény.
import { expect, it } from 'vitest';
import { liveDraft } from '../furniture/label.ts';
import { sequentialIds } from '../ids/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { buildSample, findSample } from './index.ts';

it('STAV-interier Označení po druzích / ukázka: tři A01, zrcadlená A02, úzká A03, dvě kuchyňky A05', () => {
  const m = buildSample(findSample('oznaceni-druhu')!, sequentialIds());
  const [def] = Object.values(m.schedules).filter((s) => s.source === 'furniture');
  const rows = computeSchedule(m, def!).rows.filter((r) => r.kind === 'item');
  expect(rows.map((r) => [r.cells.mark, r.cells.count])).toEqual([
    ['A01', 3],
    ['A02', 1],
    ['A03', 1],
    ['A05', undefined],
    ['A05.1', 4],
  ]);
  const texts = Object.values(m.drafts).map((d) => (liveDraft(m, d).shape as { text: string }).text);
  expect(texts.sort()).toEqual(['A01', 'A01', 'A01', 'A02', 'A03', 'A05.1', 'A05.1', 'A05.1', 'A05.1']);
});
