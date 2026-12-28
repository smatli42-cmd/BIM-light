// Dočasné kóty zařizovacího předmětu uchyceného na stěnu (docs/navrh-zarizovaci-predmety.md kap. 6): míra na osu od
// rohu nebo od souseda. Volně stojící předmět má dál odstupy nábytku (furniture-dims).
import { axisGaps } from '../fixture/gaps.ts';
import { isWallFixture } from '../fixture/kind.ts';
import { spanOf, spotOfItem } from '../fixture/spot.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import type { PieceGap } from '../temp-dims/types.ts';

/** Kóta leží před předmětem (mm od jeho čela). */
const BEFORE = 120;

/** Předmět na přímé stěně, který se měří na osu. */
export function onStraightWall(m: Model, it: Item | undefined): boolean {
  const h = it?.mount?.kind === 'face' ? it.mount.host : undefined;
  if (!it || !h || !('wall' in h) || !isWallFixture(m, it)) return false;
  const w = m.elements[h.wall];
  return w?.category === 'wall' && !(w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9);
}

export function fixtureGaps(m: Model, it: Item, around: Model): PieceGap[] {
  const spot = spotOfItem(m, it, around);
  return spot ? axisGaps(spot, spanOf(m, it).away + BEFORE) : [];
}
