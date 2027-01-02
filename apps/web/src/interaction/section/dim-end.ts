// Konec šikminy nebo hřebene jako cíl nástroje Kóta v řezu: dosah myši, zvýraznění a živá kóta podél šikminy.
import { runsAlong, type DimPoint, type Vec2 } from '@bim-light/core';
import type { DimTarget } from './dim-chain.ts';
import { DIM_SNAP_PX, MERGED_PX } from './dims.ts';
import type { SectionSpace } from './space.ts';

/** Konec šikminy jde měřit podél ní, svisle i vodorovně. */
export const ofPoint = (point: DimPoint): DimTarget => ({
  ref: point.ref,
  key: JSON.stringify(point.ref),
  ...{ a: point.at, b: point.at, point },
  dirs: point.dir ? ['aligned', 'vertical', 'horizontal'] : ['horizontal', 'vertical'],
});

/** Konec čáry má do poloviny dosahu přednost před čárou samou; vrstva slitá s lícem se nenabídne. */
export function pointDistance(sp: SectionSpace, t: DimPoint, p: Vec2): number | null {
  const d = Math.hypot(p.x - t.at.x, p.y - t.at.y);
  if (d > sp.px(DIM_SNAP_PX) || (t.line && t.line.inset > 0.5 && t.line.inset < sp.px(MERGED_PX)))
    return null;
  return Math.max(0, d - sp.px(DIM_SNAP_PX / 2));
}

/** Úsek od konce ke kurzoru podél šikminy; kótovací čára jde myší. */
export function openAlong({ at }: DimPoint, dir: Vec2, p: Vec2): [Vec2, Vec2] {
  const k = (p.x - at.x) * dir.x + (p.y - at.y) * dir.y;
  return [{ x: p.x - dir.x * k, y: p.y - dir.y * k }, p];
}

/** Zvýrazněný konec: krátká čárka napříč šikminou. */
export function pointMark({ at, dir }: DimPoint, reach: number): [Vec2, Vec2] {
  const d = dir ?? { x: 1, y: 0 };
  const k = reach / 30;
  return [
    { x: at.x - d.y * k, y: at.y + d.x * k },
    { x: at.x + d.y * k, y: at.y - d.x * k },
  ];
}

/** Konce v témže místě jako `t` (u hřebene se sejdou obě roviny střechy), nejbližší první. */
function sameSpot(sp: SectionSpace, all: readonly DimTarget[], t: DimTarget): DimTarget[] {
  const at = t.point?.at;
  if (!at) return [];
  const far = (x: DimPoint) => Math.hypot(x.at.x - at.x, x.at.y - at.y);
  return all
    .flatMap((x) => (x.point && pointDistance(sp, x.point, at) === 0 ? [{ x, d: far(x.point) }] : []))
    .sort((a, b) => a.d - b.d)
    .map(({ x }) => x);
}

/**
 * Dva konce, mezi kterými jde měřit podél šikminy: kde se konce kryjí, vybere ten, který patří k druhému. Bez takové
 * dvojice zůstanou oba, jak na ně myš ukázala. `first` s `fixed` se nemění (řetěz už má směr).
 */
export function alongPair(
  sp: SectionSpace,
  all: readonly DimTarget[],
  first: DimTarget,
  t: DimTarget,
  fixed: boolean,
): readonly [DimTarget, DimTarget] {
  const runs = (a: DimTarget, b: DimTarget) => !!a.point && !!b.point && runsAlong(a.point, b.point);
  if (!first.point || !t.point || runs(first, t)) return [first, t];
  const starts = fixed ? [first] : [first, ...sameSpot(sp, all, first)];
  const ends = [t, ...sameSpot(sp, all, t)];
  const pairs = starts.flatMap((a) => ends.map((b) => [a, b] as const));
  return pairs.find(([a, b]) => runs(a, b)) ?? [first, t];
}
