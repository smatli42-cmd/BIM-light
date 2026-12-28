// Uchycení předmětu, který už v projektu stojí (starší volný kus): stěna za jeho zády do 300 mm. Dál se nic
// neposouvá a program řekne, proč to nejde.
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { isWallFixture } from './kind.ts';
import { ATTACH_REACH, nearestWall, type WallHit } from './spot.ts';

/** O kolik smí být předmět natočený jinak než líc, aby se k němu srovnal (°). */
const TILT = 45;

function turnBetween(a: number, b: number): number {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d);
}

/** Stěna, ke které jde předmět uchytit, nebo důvod, proč to nejde. */
export function attachTarget(m: Model, it: Item): { hit: WallHit } | { why: string } {
  if (!isWallFixture(m, it))
    return { why: 'Ke stěně se uchycují jen zařizovací předměty, které u ní stojí nebo visí.' };
  const behind = (h: WallHit) => turnBetween(h.line.at(h.t).facing, it.rotation) <= TILT;
  const hit = nearestWall(m, it.storeyId, it.point, Infinity, behind);
  if (!hit) return { why: 'Za zády předmětu žádná stěna není. Otočte ho zády ke stěně.' };
  if (hit.gap > ATTACH_REACH)
    return {
      why: `Stěna za zády předmětu je ${Math.round(hit.gap)} mm daleko, uchytit jde do ${ATTACH_REACH} mm. Přisuňte ho blíž.`,
    };
  return { hit };
}
