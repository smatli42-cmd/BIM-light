// Scéna interier (STAV-interier 1–6): pohled šatny ve stylu Nábytek nese kóty k dílcům, text a popisku.
import { expect, it } from 'vitest';
import { FURNITURE_DISPLAY } from '../cabinet/furniture-display.ts';
import { layoutDimension } from '../dimension/layout.ts';
import { sequentialIds } from '../ids/index.ts';
import { viewDimensionSettings } from '../style/dimension-settings.ts';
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
  // Dvě části s mezerou (připomínka uživatele 2026-12-12), obě na jedné přímce (zarovnané).
  expect(chain.length).toBeGreaterThanOrEqual(4);
  expect(new Set(chain.map((d) => d.offset)).size).toBe(1);
  const ends = new Set(chain.flatMap((d) => [JSON.stringify(d.a), JSON.stringify(d.b)]));
  expect(ends.size).toBe(chain.length + 2);
  expect(dims.length).toBe(chain.length + 1);
  // Půdorys: běžné kóty k osám a lícům boků skříně.
  const plan = Object.values(m.dimensions).filter(
    (d) => d.kind === 'linear' && d.refs.every((r) => 'outline' in r && r.outline === 'cabinet'),
  );
  expect(plan).toHaveLength(2);
  // Kontrola rozdílu 2026-12-12: dvě řady před skříní, ne přes sebe ani skrz skříň.
  const set = viewDimensionSettings(m.display, sec);
  const ys = plan.map((d) => layoutDimension(m, d, 1, set)!.line[0]!.y);
  const cabFront = Object.values(m.cabinets)[0]!.position.y - 600;
  expect(Math.abs(ys[0]! - ys[1]!)).toBeGreaterThanOrEqual(200);
  for (const y of ys) expect(y).toBeLessThan(cabFront);
  const drafts = Object.values(m.drafts).filter(
    (d) => d.owner.kind === 'section' && d.owner.sectionId === sec.id,
  );
  expect(drafts.map((d) => d.shape.kind).sort()).toEqual(['label', 'text']);
});
