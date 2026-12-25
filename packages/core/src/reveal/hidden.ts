// Vrstvy v ostění skryté stylem pohledu (O1): značka na kopii otvoru, která žije jen ve výpočtu kresby (stejně
// jako značka výškového pásu u stěny, wall/band-mark.ts). 3D, IFC a výkaz čtou původní otvor, skrytí je nezmění.
import type { Opening } from '../opening/types.ts';
import type { RevealKind } from './stack.ts';

const marks = new WeakMap<Opening, ReadonlySet<RevealKind>>();
const NONE: ReadonlySet<RevealKind> = new Set();

export function markHiddenReveal(o: Opening, kinds: ReadonlySet<RevealKind>): Opening {
  marks.set(o, kinds);
  return o;
}

export const hiddenReveal = (o: Opening): ReadonlySet<RevealKind> => marks.get(o) ?? NONE;
