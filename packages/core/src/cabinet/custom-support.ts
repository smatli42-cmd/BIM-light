// Vlastní podpěra police (STAV-tvary-3d D 5): kování `bracket` s typem ze šablony. Počet a rozteč má jako konzole
// L; hloubku převezme od police, horním lícem dosedne pod ni a zády na stěnu nebo na záda skříně.
import type { Model } from '../model/types.ts';
import { fittedPart, placePart, type PlacedPart } from './custom-part.ts';
import { FITTING_PREFIX, supportCount, supportXs, type CabinetFitting } from './fittings.ts';
import { boardBox, type CabinetFrame, type LocalBox } from './frame.ts';
import type { Cabinet } from './types.ts';

/** O kolik police přesahuje podpěru vpředu (jako u konzole L). */
const FRONT = 20;
/** Záda nebo obkladová deska do této mezery za policí se berou jako opora (mm). */
const GAP = 40;

/** Rovina, o kterou se podpěra v ose `x` opře: líc zad těsně za policí, jinak zadní hrana police. */
function backPlane(c: Cabinet, k: LocalBox, x: number): number {
  const edge = k.y + k.dy;
  const faces = c.boards
    .filter((b) => b.orientation === 'front')
    .map(boardBox)
    .filter((b) => b.x <= x && b.x + b.dx >= x && b.z < k.z - 1 && b.z + b.dz >= k.z)
    .map((b) => b.y)
    .filter((y) => y >= edge - 1 && y <= edge + GAP);
  return faces.length ? Math.min(...faces) : edge;
}

/** Usazené kusy jednoho kování; prázdné = chybí police nebo typ. */
export function supportParts(m: Model, c: Cabinet, f: CabinetFrame, x: CabinetFitting): PlacedPart[] {
  const host = c.boards.find((b) => b.id === x.host);
  if (!host || !x.typeId) return [];
  const k = boardBox(host);
  return supportXs(k, supportCount(x, k)).flatMap((xc, i) => {
    const back = backPlane(c, k, xc);
    const got = fittedPart(m, x.typeId, 'shelfSupport', { depth: back - k.y - FRONT });
    if (!got) return [];
    const { width, height } = got.shape;
    return [
      placePart(
        f,
        {
          id: `${FITTING_PREFIX}${x.id}:${i}`,
          mount: 'shelfSupport',
          type: got.type,
          shape: got.shape,
          hostId: host.id,
        },
        { x: xc - width / 2, back, z: k.z - height },
      ),
    ];
  });
}
