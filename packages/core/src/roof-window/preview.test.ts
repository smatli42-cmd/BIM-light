// Náhled typu střešního okna v editoru (Rozhodl Code 48, připomínka uživatele 2026-12-12): okno ve výseku
// šikmé střechy 35° se skladbou, kolmo k rovině, s ostěním – ne ve stěně (3D i půdorys).
import { describe, expect, it } from 'vitest';
import { findRoof } from '../roof/queries.ts';
import { roofHoleRims } from '../roof/hole-rims.ts';
import { templateByKey, typeFromTemplate } from '../window/library.ts';
import { windowPlanPreview } from '../window/plan-preview.ts';
import type { WindowType } from '../window/types.ts';
import { roofWindowFrame } from './frame.ts';
import { ROOF_PREVIEW_SLOPE, roofWindowPreview } from './preview.ts';
import { roofWindowSolids } from './solids.ts';

const N = 'STAV-okna-dvere RC 48';

function roofType(template = 'stresni-kyvne-78x118'): WindowType {
  const t = templateByKey(template);
  if (!t) throw new Error(template);
  return { ...typeFromTemplate(t), id: 'typ-nahledu', mark: 'O9' };
}

describe(`${N}: náhled střešního okna ve střeše`, () => {
  it(`${N}: okno sedí ve střeše 35° (ne ve stěně), kolmo k rovině, otvor má ostění`, () => {
    const r = roofWindowPreview(roofType());
    if (typeof r === 'string') throw new Error(r);
    const roof = findRoof(r.model, r.roofId);
    const o = r.model.slabOpenings[r.openingId];
    expect(roof && o?.roofPlace).toBeTruthy();
    expect(Object.keys(r.model.openings)).toHaveLength(0);
    expect(o?.hostIds).toEqual([r.roofId]);
    const f = o && roofWindowFrame(r.model, o);
    expect(f?.plane.slope ?? 0).toBeCloseTo(ROOF_PREVIEW_SLOPE, 3);
    // Okno kolmo k rovině: osa n svírá se svislicí úhel sklonu.
    expect(Math.acos(f?.n.z ?? 0) * (180 / Math.PI)).toBeCloseTo(ROOF_PREVIEW_SLOPE, 3);
    expect(roof && roofHoleRims(r.model, roof).length).toBeGreaterThan(0);
    expect(o && roofWindowSolids(r.model, o).length).toBeGreaterThan(0);
  });

  it(`${N}: půdorysný náhled typu střešního okna kreslí střechu a střešní okno, žádnou stěnu`, () => {
    const p = windowPlanPreview(roofType());
    if (typeof p === 'string') throw new Error(p);
    const roles = new Set(p.drawing.primitives.map((x) => x.source.role));
    expect([...roles].some((x) => x.includes('střešní okno'))).toBe(true);
    expect([...roles].some((x) => x.includes('stěn'))).toBe(false);
    expect(p.drawing.primitives.length).toBeGreaterThan(4);
  });

  it(`${N}: náhled jde i pro výlez a výklopně-kyvné okno`, () => {
    for (const t of ['stresni-vylez-55x78', 'stresni-vyklopne-114x118'])
      expect(typeof roofWindowPreview(roofType(t))).not.toBe('string');
  });
});
