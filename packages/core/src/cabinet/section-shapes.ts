// Podrobnost skutečných tvarů v řezu a pohledu (položka kresby `cabinet.viewShapes`, items-shapes.ts).
import type { ElementGraphics } from '../style/graphics.ts';
import { isFittingId } from './fittings.ts';
import { isClipId, isLegId } from './leg-solids.ts';
import { isRailId } from './rails.ts';
import { isRollerId, isTrackId } from './sliding-tracks.ts';
import type { CabinetSolid } from './solids.ts';

/** Kreslí se skutečné tvary kování a profilů? */
export const shapesShown = (g: ElementGraphics | undefined) => !g || !!g.item('cabinet.viewShapes');

/**
 * Hrubá podrobnost a zakryté hrany: kování jedním vnějším obrysem celého kusu, duté profily a vlysy obalem.
 * Šatní tyč má svůj tvar vždy (schváleno 26. 12.).
 */
export function simplified(x: CabinetSolid): CabinetSolid[] {
  if (x.bulk === undefined || isRailId(x.boardId)) return [x];
  if (x.boardId.startsWith('handle:') || isFittingId(x.boardId))
    return [{ ...x, whole: x.boardId, outerOnly: true }];
  const { bulk, creases: _c, ...rest } = x;
  return bulk ? [{ ...rest, faces: bulk }] : [];
}

/** Položky kresby, které v řezu a pohledu kreslí díly skříně vlastní čárou. */
export type CabinetPartItem =
  | 'cabinet.viewTrack'
  | 'cabinet.viewRoller'
  | 'cabinet.viewLegs'
  | 'cabinet.viewClips'
  | 'cabinet.viewShapes'
  | 'cabinet.viewUpholstery';

/**
 * Položka, jejímž perem, typem čáry a barvou se kreslí pohledové hrany tělesa (fronta RN2712-1); null = pero pohledu
 * skříně jako ostatní dílce. `soft` = díly čalounění.
 */
export function partItem(x: CabinetSolid | undefined, soft: ReadonlySet<string>): CabinetPartItem | null {
  if (!x) return null;
  if (soft.has(x.boardId)) return 'cabinet.viewUpholstery';
  if (isRollerId(x.boardId)) return 'cabinet.viewRoller';
  if (isTrackId(x.boardId)) return 'cabinet.viewTrack';
  if (isLegId(x.boardId)) return 'cabinet.viewLegs';
  if (isClipId(x.boardId)) return 'cabinet.viewClips';
  return x.bulk !== undefined && !isRailId(x.boardId) ? 'cabinet.viewShapes' : null;
}
