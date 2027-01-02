// Délkové kóty v okně řezu – společné pro nástroj Kóta a Výběr: kóta pod kurzorem a zarovnání kótovací čáry na
// rovnoběžnou kótu poblíž (pravidla-interakce: kóty 3, jako v půdorysu).
import {
  dot,
  sectionDimAxis,
  sectionDimPoints,
  sectionDimShown,
  sectionDimView,
  snapSectionDimLine,
  type Id,
  type SectionDimension,
  type SectionLineSnap,
  type Vec2,
} from '@bim-light/core';
import { segDist } from '../screen.ts';
import type { SectionSpace } from './space.ts';

/** Dosah cíle kóty a zarovnání čáry (px). */
export const DIM_SNAP_PX = 8;
/** Hranice vrstev blíž k líci ustoupí; o pixel míň než dosah, ať klik přímo na ni líc vždy chytne. */
export const MERGED_PX = DIM_SNAP_PX - 1;
const HIT_PX = 6;

export interface SectionDimHit {
  readonly id: Id;
  readonly offset: number;
}

/** Posun myši podél kótovací čáry a napříč (napříč kladně doleva od směru čáry). */
export function dimShift(
  d: SectionDimension,
  pts: readonly [Vec2, Vec2],
  by: Vec2,
): { along: number; across: number } {
  const t = sectionDimAxis(d, pts);
  return { along: dot(by, t), across: dot(by, { x: -t.y, y: t.x }) };
}

/** Jak daleko od kótovací čáry může číslo být (mm papíru). */
const NUMBER_REACH = 12;

/** Vzdálenost kurzoru od okraje čísla podél kótovací čáry a napříč (záporná = uvnitř); null = kóta se nekreslí. */
function numberGap(sp: SectionSpace, d: SectionDimension, p: Vec2): { along: number; across: number } | null {
  const got = sp.sec && sectionDimView(sp.s.model, sp.sec, d);
  if (!got) return null;
  const by = dimShift(d, got.pts, { x: p.x - got.at.x, y: p.y - got.at.y });
  return { along: Math.abs(by.along) - got.half, across: Math.abs(by.across) - got.high };
}

/** Stojí kurzor na čísle kóty (i posunutém mimo kótu)? */
export function onDimNumber(sp: SectionSpace, d: SectionDimension, p: Vec2): boolean {
  const g = numberGap(sp, d, p);
  return !!g && g.along <= sp.px(3) && g.across <= sp.px(3);
}

/** Klik na kótu u čísla: i na čáru pod ním. Dál na čáře se kóta jen vybere a číslo zůstane volné k posunutí. */
export const atDimNumber = (sp: SectionSpace, d: SectionDimension, p: Vec2): boolean =>
  (numberGap(sp, d, p)?.along ?? Infinity) <= sp.px(3);

/** Kóta pod kurzorem (do 6 px od kótovací čáry, jako výběr v půdorysu). */
export function sectionDimAt(sp: SectionSpace, p: Vec2): SectionDimHit | null {
  const { s, sec } = sp;
  if (!sec) return null;
  for (const d of Object.values(s.model.sectionDims)) {
    if (d.sectionId !== sec.id || !sectionDimShown(s.model, sec, d)) continue;
    const pts = sectionDimPoints(s.model, sec, d);
    if (!pts) continue;
    // Číslo stojí u čáry: vzdálené kóty nemusí počítat celou kresbu (výkres s mnoha kótami při pohybu myši).
    const by = dimShift(d, pts, { x: p.x - pts[0].x, y: p.y - pts[0].y });
    const near = Math.abs(by.across) <= NUMBER_REACH * sec.scale + sp.px(3);
    if (segDist(p, pts[0], pts[1]) <= sp.px(HIT_PX) || (near && onDimNumber(sp, d, p)))
      return { id: d.id, offset: d.offset };
  }
  return null;
}

/** Poloha kótovací čáry u `at`, zarovnaná na rovnoběžnou kótu poblíž (kóty `exclude` se nepočítají). */
export function alignDimLine(
  sp: SectionSpace,
  vertical: boolean,
  span: [number, number],
  at: number,
  exclude: readonly Id[] = [],
): SectionLineSnap {
  const ex = new Set(exclude);
  return snapSectionDimLine(sp.s.model, sp.sectionId, vertical, span, at, sp.px(DIM_SNAP_PX), ex);
}
