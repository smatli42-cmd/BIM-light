// Zarovnání kótovací čáry v řezu a pohledu na rovnoběžnou kótu poblíž (pravidla-interakce / kóty 3, jako
// snapDimensionLine v půdorysu; připomínka uživatele 2026-12-12: „chci aby se koty zarovnavaly na sebe“).
// Kóta v řezu je svislá nebo vodorovná: čára leží na u (svislá) nebo z (vodorovná) = `offset`.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sectionRefCoord } from './value.ts';

/** Nejdál takhle daleko (mm podél čáry) od sebe smí být dvě kóty, aby se zarovnaly (jako v půdorysu). */
const REACH_MM = 5000;

export interface SectionLineSnap {
  /** Poloha čáry po přichycení. */
  readonly offset: number;
  /** Kóta, na jejíž čáru se nová zarovnala. */
  readonly alignWith: Id | null;
  /** Vodítko přes obě kóty (souřadnice výkresu u, z). */
  readonly guide: readonly [Vec2, Vec2] | null;
}

/**
 * Přichytí polohu čáry `at` na čáru rovnoběžné kóty téhož řezu do `tol` mm. `span` = rozsah nové kóty podél
 * čáry (z u svislé, u u vodorovné); `exclude` = kóty, které se právě hýbou.
 */
export function snapSectionDimLine(
  model: Model,
  sectionId: Id,
  vertical: boolean,
  span: readonly [number, number],
  at: number,
  tol: number,
  exclude: ReadonlySet<Id> = new Set(),
): SectionLineSnap {
  const s = model.sections[sectionId];
  const none = { offset: at, alignWith: null, guide: null };
  if (!s) return none;
  const [lo, hi] = [Math.min(...span), Math.max(...span)];
  let best: { d: number; offset: number; id: Id; lo: number; hi: number } | null = null;
  for (const e of Object.values(model.sectionDims)) {
    if (e.sectionId !== sectionId || exclude.has(e.id)) continue;
    if ((e.orientation === 'vertical') !== vertical) continue;
    const [a, b] = [sectionRefCoord(model, s, e.a), sectionRefCoord(model, s, e.b)];
    if (a === null || b === null) continue;
    const [elo, ehi] = [Math.min(a, b), Math.max(a, b)];
    if (Math.max(lo, elo) - Math.min(hi, ehi) > REACH_MM) continue;
    const d = Math.abs(e.offset - at);
    if (d <= tol && (!best || d < best.d)) best = { d, offset: e.offset, id: e.id, lo: elo, hi: ehi };
  }
  if (!best) return none;
  const [g0, g1] = [Math.min(lo, best.lo), Math.max(hi, best.hi)];
  const c = best.offset;
  const guide: [Vec2, Vec2] = vertical
    ? [
        { x: c, y: g0 },
        { x: c, y: g1 },
      ]
    : [
        { x: g0, y: c },
        { x: g1, y: c },
      ];
  return { offset: c, alignWith: best.id, guide };
}
