// Hloubka základové spáry pod upraveným terénem. Terén ještě v projektu není (staví se zvlášť): bere se úroveň UT
// z výškové kóty terénu v půdorysu, jinak obvyklých −300 pod podlahou.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export const DEFAULT_GROUND = -300;

/** Upravený terén u podlaží (mm nad ±0,000): nejnižší UT z kót terénu, jinak výchozí. */
export function groundLevel(m: Model, storeyId: Id): number {
  const own = Object.values(m.planLevelDims).flatMap((d) =>
    d.storeyId === storeyId && typeof d.ut === 'number' ? [d.ut] : [],
  );
  return own.length ? Math.min(...own) : DEFAULT_GROUND;
}
