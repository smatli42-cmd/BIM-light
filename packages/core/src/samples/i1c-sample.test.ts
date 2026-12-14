// Scéna i1c (STAV-interier I1c 1–6): šatna a pokoj s označeným nábytkem, popiskami a výpisy.
import { expect, it } from 'vitest';
import { allFurnitureFacts } from '../furniture/facts.ts';
import { liveDraft } from '../furniture/label.ts';
import { sequentialIds } from '../ids/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { buildSample, findSample } from './index.ts';

it('STAV-interier I1c 1–6: ukázka i1c – označení A01 / N01, místnosti, popisky a výpis jen šatny', () => {
  const m = buildSample(findSample('i1c')!, sequentialIds());
  const facts = allFurnitureFacts(m);
  expect(facts.map((f) => `${f.mark} ${f.room}`).sort()).toEqual([
    'A01 104 Šatna',
    'A02 104 Šatna',
    'N01 105 Pokoj',
    'N02 105 Pokoj',
  ]);
  const labels = Object.values(m.drafts).map((d) => liveDraft(m, d).shape as { text: string });
  // Skříně šatny jsou bez popisky (zkouší se na nich Přidat popisku), popsané jsou stůl a postel.
  expect(labels.map((s) => s.text.slice(0, 3)).sort()).toEqual(['N01', 'N02']);
  const closet = Object.values(m.schedules).find((s) => s.name === 'Výpis nábytku – šatna')!;
  const rows = computeSchedule(m, closet).rows.filter((r) => r.kind === 'item');
  expect(rows.map((r) => r.cells['mark'])).toEqual(['A01', 'A02']);
});
