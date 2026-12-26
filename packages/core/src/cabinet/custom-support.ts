// Vlastní podpěra police (STAV-tvary-3d D 5): kování `bracket` s typem ze šablony. Počet a rozteč má jako konzole
// L; hloubku převezme od police, horním lícem dosedne pod ni a zády na stěnu nebo na záda skříně.
import type { Model } from '../model/types.ts';
import { fittedPart, fittedProblem, placePart, type PlacedPart } from './custom-part.ts';
import { FITTING_PREFIX, supportCount, supportXs, type CabinetFitting } from './fittings.ts';
import { fittingPlace, type FittingPlace } from './fitting-side.ts';
import { boardBox, type CabinetFrame } from './frame.ts';
import type { Cabinet } from './types.ts';

/** O kolik police přesahuje podpěru vpředu (jako u konzole L). */
const FRONT = 20;
/** Záda nebo obkladová deska do této mezery za policí se berou jako opora (mm). */
const GAP = 40;

/** Rovina, o kterou se podpěra v ose `x` opře: líc zad těsně za policí, jinak zadní hrana police. */
function backPlane(c: Cabinet, { box: k, to, parallel }: FittingPlace, x: number): number {
  const edge = k.y + k.dy;
  const faces = c.boards
    .filter((b) => b.orientation === parallel)
    .map((b) => to(boardBox(b)))
    .filter((b) => b.x <= x && b.x + b.dx >= x && b.z < k.z - 1 && b.z + b.dz >= k.z)
    .map((b) => b.y)
    .filter((y) => y >= edge - 1 && y <= edge + GAP);
  return faces.length ? Math.min(...faces) : edge;
}

/**
 * Proč vlastní podpěra pod polici nejde: kontrola šablony při hloubce police neprojde, nebo je díl i s nejmenší
 * dovolenou mírou hlubší než police a čněl by přes její hranu. null = v pořádku nebo konzole L.
 */
export function supportProblem(m: Model, c: Cabinet, x: CabinetFitting): string | null {
  const host = x.typeId && c.boards.find((b) => b.id === x.host);
  if (!host) return null;
  const at = fittingPlace(c, host, x);
  const k = at.box;
  for (const xc of supportXs(k, supportCount(x, k))) {
    const room = backPlane(c, at, xc) - k.y;
    const got = fittedPart(m, x.typeId, 'shelfSupport', { depth: room - FRONT });
    const why = got && fittedProblem(got);
    if (why) return why;
    if (got && got.shape.depth > room + 1)
      return `Podpěra ${got.type.name} (hloubka ${Math.round(got.shape.depth)} mm) je hlubší než police ${host.name} (${Math.round(room)} mm)`;
  }
  return null;
}

/** Usazené kusy jednoho kování; prázdné = chybí police nebo typ. */
export function supportParts(m: Model, c: Cabinet, f: CabinetFrame, x: CabinetFitting): PlacedPart[] {
  const host = c.boards.find((b) => b.id === x.host);
  if (!host || !x.typeId) return [];
  const at = fittingPlace(c, host, x);
  const k = at.box;
  return supportXs(k, supportCount(x, k)).flatMap((xc, i) => {
    const back = backPlane(c, at, xc);
    const got = fittedPart(m, x.typeId, 'shelfSupport', { depth: back - k.y - FRONT });
    if (!got) return [];
    const { width, height } = got.shape;
    const part = placePart(
      at.frame(f),
      {
        id: `${FITTING_PREFIX}${x.id}:${i}`,
        mount: 'shelfSupport',
        type: got.type,
        shape: got.shape,
        hostId: host.id,
      },
      { x: xc - width / 2, back, z: k.z - height },
    );
    return [{ ...part, box: at.back(part.box) }];
  });
}
