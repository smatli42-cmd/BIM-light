// Tělesa skříně tak, jak je ukazuje výkres řezu nebo pohledu: u výkresu části jen vybrané dílce a u pohledu shora
// překlopená (piece-drawing/turn.ts). Všechny kresby skříně na výkrese berou tělesa odsud.
import { solidKernelVersion } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { partSolids, wholeOf } from '../piece-drawing/scope.ts';
import { sheetSolids } from '../piece-drawing/turn.ts';
import type { SectionFrame } from '../section/frame.ts';
import { sharedBuild } from '../solids-3d/scene-track.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Tělesa skříně pro všechny řezy, pohledy a značky jednou. */
let shared = sharedBuild(cabinetSolids);
/** Knihovna odečítání, se kterou jsou spočítaná (načte se až za běhu). */
let sharedWith = solidKernelVersion();

function solidsOf(m: Model, c: Cabinet): CabinetSolid[] {
  if (sharedWith !== solidKernelVersion()) {
    shared = sharedBuild(cabinetSolids);
    sharedWith = solidKernelVersion();
  }
  return shared(m, c);
}

export const drawnSolids = (m: Model, c: Cabinet, f: SectionFrame): readonly CabinetSolid[] =>
  sheetSolids(f, partSolids(c, solidsOf(m, wholeOf(c))));
