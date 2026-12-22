// Délkové kóty v okně řezu – společné pro nástroj Kóta a Výběr: kóta pod kurzorem a zarovnání kótovací čáry na
// rovnoběžnou kótu poblíž (pravidla-interakce: kóty 3, jako v půdorysu).
import {
  sectionDimPoints,
  snapSectionDimLine,
  type Id,
  type SectionLineSnap,
  type Vec2,
} from '@bim-light/core';
import { segDist } from './prims.ts';
import type { SectionSpace } from './space.ts';

/** Dosah cíle kóty a zarovnání čáry (px). */
export const DIM_SNAP_PX = 8;
const HIT_PX = 6;

export interface SectionDimHit {
  readonly id: Id;
  readonly vertical: boolean;
  readonly offset: number;
}

/** Kóta pod kurzorem (do 6 px od kótovací čáry, jako výběr v půdorysu). */
export function sectionDimAt(sp: SectionSpace, p: Vec2): SectionDimHit | null {
  const { s, sec } = sp;
  if (!sec) return null;
  for (const d of Object.values(s.model.sectionDims)) {
    if (d.sectionId !== sec.id) continue;
    const pts = sectionDimPoints(s.model, sec, d);
    if (pts && segDist(p, pts[0], pts[1]) <= sp.px(HIT_PX))
      return { id: d.id, vertical: d.orientation === 'vertical', offset: d.offset };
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
