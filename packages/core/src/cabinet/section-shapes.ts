// Podrobnost skutečných tvarů v řezu a pohledu (položka kresby `cabinet.viewShapes`, items-shapes.ts).
import type { ElementGraphics } from '../style/graphics.ts';
import { isFittingId } from './fittings.ts';
import { isRailId } from './rails.ts';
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
  const { bulk, whole: _w, creases: _c, ...rest } = x;
  return bulk ? [{ ...rest, faces: bulk }] : [];
}
