// Je místnost v podkroví? Panel podle toho nabídne podhled po šikminách (P10).
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { facesOver } from './above.ts';
import { slopeAngle } from './attic.ts';
import { roomFloorLevel, roomPolys } from './solve.ts';

/** Plochá střecha se spádem do odvodnění podkroví nedělá (°). */
const LEAST_SLOPE = 10;

/** Nad místností je šikmá střecha a není nad ní strop s patrem. */
export const atticFits = (m: Model, r: Room): boolean =>
  facesOver(m, r, roomPolys(m, r), roomFloorLevel(m, r)).some(
    (f) => f.kind === 'roof' && slopeAngle(f) > LEAST_SLOPE,
  );
