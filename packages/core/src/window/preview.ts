// Náhled typu okna / dveří bez modelu (editor okna, editor typů): okno ve kusu stěny dané tloušťky,
// vnější líc v y = 0, vnitřek na +y; x okna (zleva při pohledu zevnitř) jde ve světě od x = šířka k 0.
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import type { FillPlace } from './place.ts';
import type { WindowType } from './types.ts';

/** Výchozí tloušťka stěny náhledu (mm). */
export const PREVIEW_WALL = 300;

export function previewPlace(type: WindowType, mirror = false, thickness = PREVIEW_WALL): FillPlace {
  const opening = {
    id: 'náhled',
    sill: type.kind === 'window' ? Math.max(1, type.sill) : 0,
    width: type.width,
    height: type.height,
  } as unknown as Opening;
  // Rovná referenční čára po vnějším líci; vnitřek je na +y (levá normála úsečky zprava doleva).
  const wall = {
    path: { kind: 'line', start: { x: type.width, y: 0 }, end: { x: 0, y: 0 } },
  } as unknown as Wall;
  const d = type.frame.depth;
  const p = type.placement;
  const raw =
    p.ref === 'exterior'
      ? p.offset
      : p.ref === 'interior'
        ? thickness - d - p.offset
        : (thickness - d) / 2 + p.offset;
  return {
    opening,
    fill: { typeId: type.id, openSide: 'ref', mirror },
    type,
    wall,
    width: type.width,
    height: type.height,
    bottom: 0,
    aboveFloor: type.sill,
    thickness,
    vExt: 0,
    inward: -1,
    overExt: 0,
    overInt: 0,
    frameDepth: Math.max(0, Math.min(thickness - d, raw)),
    s0: 0,
    s1: type.width,
    xAlongS: true,
  };
}
