// Přichytávání k odkazu trasování (připomínka uživatele 2026-12-01; Archicad Trace & Reference, Revit Underlay):
// body a hrany prvků jiného podlaží (konce a osy stěn, líce, rohy, středy, průsečíky, hrany desek, střech,
// otvorů v deskách a trámů) se nabízejí stejně jako vlastní prvky (základ 20). Půdorys je 2D, takže bod se do
// roviny aktivního podlaží promítne sám (bere se jen x, y). Kandidát nenese id prvku: prvek odkazu nejde
// vybrat, upravit ani se k němu napojit (stěna z jiného podlaží není napojení, základ 24).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWallGeometry, type WallGeometry } from '../wall/geometry.ts';
import { outlineCorners, snapCandidates } from './candidates.ts';
import { outlineCandidates, outlinePoints, snapOutlines, type SnapOutline } from './outline-snap.ts';
import type { SnapCandidate } from './types.ts';

/** Geometrie odkazového podlaží pro přichytávání (předpočítaná, výkon při pohybu myši). */
export interface SnapTrace {
  readonly storeyId: Id;
  readonly geoms: readonly WallGeometry[];
  readonly outlines: readonly SnapOutline[];
}

/** O kolik má vlastní prvek přednost před odkazem ve stejném bodě (zlomek kroku priority). */
const TRACE_PRIORITY = 0.25;

/** Data odkazu: stěny, desky, otvory v deskách, střechy a trámy podlaží `storeyId`. */
export function snapTrace(model: Model, storeyId: Id): SnapTrace {
  return {
    storeyId,
    geoms: [...allWallGeometry(model, storeyId).values()],
    outlines: snapOutlines(model, storeyId),
  };
}

/** Kandidáti z odkazu v dosahu kurzoru: popisek „… · odkaz“, bez id prvku, mírně za vlastními. */
export function traceCandidates(
  t: SnapTrace,
  raw: Vec2,
  tol: number,
  from: Vec2 | null = null,
): SnapCandidate[] {
  const extra = outlineCandidates(t.outlines, t.geoms, raw, tol, from);
  return snapCandidates(t.geoms, raw, tol, from, undefined, extra).map((c) => ({
    point: c.point,
    kind: c.kind,
    label: `${c.label} · odkaz`,
    priority: c.priority + TRACE_PRIORITY,
    traced: true,
  }));
}

/** Rohy prvků odkazu – i z nich vedou pomocné čáry vodorovně / svisle. */
export const traceCorners = (t: SnapTrace): Vec2[] => [
  ...outlineCorners(t.geoms),
  ...outlinePoints(t.outlines),
];
