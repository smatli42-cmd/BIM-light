// Délkové kóty v okně řezu – společné pro nástroj Kóta a Výběr: kóta pod kurzorem a zarovnání kótovací čáry na
// rovnoběžnou kótu poblíž (pravidla-interakce: kóty 3, jako v půdorysu).
import {
  sectionDimPoints,
  sectionDimView,
  snapSectionDimLine,
  type Id,
  type SectionDimension,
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

/** Jak daleko od kótovací čáry může číslo být (mm papíru). */
const NUMBER_REACH = 12;

/** Stojí kurzor na čísle kóty (i posunutém mimo kótu)? */
export function onDimNumber(sp: SectionSpace, d: SectionDimension, p: Vec2): boolean {
  const got = sp.sec && sectionDimView(sp.s.model, sp.sec, d);
  if (!got) return false;
  const [du, dv] = [Math.abs(p.x - got.at.x), Math.abs(p.y - got.at.y)];
  const [along, across] = d.orientation === 'vertical' ? [dv, du] : [du, dv];
  return along <= got.half + sp.px(3) && across <= got.high + sp.px(3);
}

/** Kóta pod kurzorem (do 6 px od kótovací čáry, jako výběr v půdorysu). */
export function sectionDimAt(sp: SectionSpace, p: Vec2): SectionDimHit | null {
  const { s, sec } = sp;
  if (!sec) return null;
  for (const d of Object.values(s.model.sectionDims)) {
    if (d.sectionId !== sec.id) continue;
    const pts = sectionDimPoints(s.model, sec, d);
    if (!pts) continue;
    // Číslo stojí u čáry: vzdálené kóty nemusí počítat celou kresbu (výkres s mnoha kótami při pohybu myši).
    const across = Math.abs(d.orientation === 'vertical' ? p.x - pts[0].x : p.y - pts[0].y);
    const near = across <= NUMBER_REACH * sec.scale + sp.px(3);
    if (segDist(p, pts[0], pts[1]) <= sp.px(HIT_PX) || (near && onDimNumber(sp, d, p)))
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
