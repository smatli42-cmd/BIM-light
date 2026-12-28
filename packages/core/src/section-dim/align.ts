// Zarovnání kótovací čáry v řezu a pohledu na rovnoběžnou kótu poblíž (pravidla-interakce / kóty 3, jako
// snapDimensionLine v půdorysu; připomínka uživatele 2026-12-12: „chci aby se koty zarovnavaly na sebe“).
// Kóta v řezu je svislá nebo vodorovná: čára leží na u (svislá) nebo z (vodorovná) = `offset`.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { viewShows } from '../view/hidden.ts';
import { sectionRefCoord } from './value.ts';

/** Čára kóty řezu: směr, poloha a rozsah podél čáry. */
interface Row {
  readonly id: Id;
  readonly vertical: boolean;
  readonly offset: number;
  readonly lo: number;
  readonly hi: number;
}

/** Čáry kót řezů jednou na model (snap běží při každém pohybu myši). */
const rowsCache = new WeakMap<Model, Map<Id, Row[]>>();

export function sectionDimRows(model: Model, sectionId: Id): readonly Row[] {
  const bySection = rowsCache.get(model) ?? new Map<Id, Row[]>();
  rowsCache.set(model, bySection);
  const hit = bySection.get(sectionId);
  if (hit) return hit;
  const s = model.sections[sectionId];
  const rows: Row[] = [];
  for (const e of Object.values(model.sectionDims)) {
    if (!s || e.sectionId !== sectionId || !viewShows(model, s, e.id)) continue;
    const [a, b] = [sectionRefCoord(model, s, e.a), sectionRefCoord(model, s, e.b)];
    if (a === null || b === null) continue;
    const vertical = e.orientation === 'vertical';
    rows.push({ id: e.id, vertical, offset: e.offset, lo: Math.min(a, b), hi: Math.max(a, b) });
  }
  bySection.set(sectionId, rows);
  return rows;
}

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
  const none = { offset: at, alignWith: null, guide: null };
  const [lo, hi] = [Math.min(...span), Math.max(...span)];
  let best: (Row & { d: number }) | null = null;
  for (const e of sectionDimRows(model, sectionId)) {
    if (exclude.has(e.id) || e.vertical !== vertical) continue;
    if (Math.max(lo, e.lo) - Math.min(hi, e.hi) > REACH_MM) continue;
    const d = Math.abs(e.offset - at);
    if (d <= tol && (!best || d < best.d)) best = { ...e, d };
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
