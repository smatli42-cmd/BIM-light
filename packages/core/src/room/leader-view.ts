// Odkazová čára razítka místnosti v pohledu (úchyty v UI, dotaz pro AI): velikost razítka závisí na
// měřítku a údajích razítka stylu pohledu, proto se začátek čáry počítá pro konkrétní pohled.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { fittedStampLines, stampCenter, stampLayout } from './draw.ts';
import { roomLeaderPoints } from './draw-leader.ts';
import { roomGeometry } from './geometry.ts';
import type { StampBox } from './leader.ts';
import { stampLookIn } from './stamp-look.ts';
import type { Room } from './types.ts';

/** Obdélník razítka místnosti v pohledu (mm modelu). */
export function stampBoxInView(model: Model, view: View, r: Room): StampBox {
  const g = roomGeometry(model, r);
  const look = stampLookIn(model, view, r);
  const lay = stampLayout(fittedStampLines(model, r, g, look, view.scale), view.scale, look);
  return { c: stampCenter(r), halfW: lay.halfW, halfH: lay.halfH };
}

/** Body odkazové čáry v pohledu (začátek na razítku, lomy, konec); null = čára vypnutá. */
export function roomLeaderInView(model: Model, view: View, r: Room): Vec2[] | null {
  return roomLeaderPoints(r, stampBoxInView(model, view, r), view.scale);
}
