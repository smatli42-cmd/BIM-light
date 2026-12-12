// Scéna interier (STAV-interier 1–6): pohled šatny ve stylu Nábytek nese kóty k dílcům, text a popisku.
import { expect, it } from 'vitest';
import { FURNITURE_DISPLAY } from '../cabinet/furniture-display.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

it('STAV-interier 1–6: ukázka šatny – pohled ve stylu Nábytek, výškové kóty k dílcům, kóta boku, řetěz po osách polic, kóty v půdorysu, text a popiska', () => {
  const m = buildSample(findSample('interier')!, sequentialIds());
  const sec = Object.values(m.sections).find((s) => s.name === 'Šatna – pohled S1')!;
  expect(sec.styleId).toBe(FURNITURE_DISPLAY.style);
  const levels = Object.values(m.levelDims).filter((d) => d.sectionId === sec.id);
  expect(levels.map((d) => d.ref.kind)).toEqual(['board', 'board']);
  const dims = Object.values(m.sectionDims).filter((d) => d.sectionId === sec.id);
  // Kóta tloušťky boku a řetěz po osách vodorovných dílců (pokyn uživatele 2026-12-12).
  const chain = dims.filter((d) => d.a.kind === 'board' && d.a.edge === 'axis');
  expect(chain.length).toBeGreaterThanOrEqual(5);
  expect(dims.length).toBe(chain.length + 1);
  // Půdorys: běžné kóty k osám a lícům boků skříně.
  const plan = Object.values(m.dimensions).filter(
    (d) => d.kind === 'linear' && d.refs.every((r) => 'outline' in r && r.outline === 'cabinet'),
  );
  expect(plan).toHaveLength(2);
  const drafts = Object.values(m.drafts).filter(
    (d) => d.owner.kind === 'section' && d.owner.sectionId === sec.id,
  );
  expect(drafts.map((d) => d.shape.kind).sort()).toEqual(['label', 'text']);
});
