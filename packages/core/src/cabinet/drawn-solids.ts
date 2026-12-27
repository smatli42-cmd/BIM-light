// Tělesa skříně tak, jak je ukazuje výkres řezu nebo pohledu: u výkresu části jen vybrané dílce a u pohledu shora
// překlopená (piece-drawing/turn.ts). Všechny kresby skříně na výkrese berou tělesa odsud.
import type { Model } from '../model/types.ts';
import { partSolids, wholeOf } from '../piece-drawing/scope.ts';
import { sheetSolids } from '../piece-drawing/turn.ts';
import type { SectionFrame } from '../section/frame.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

export const drawnSolids = (m: Model, c: Cabinet, f: SectionFrame): readonly CabinetSolid[] =>
  sheetSolids(f, partSolids(c, cabinetSolids(m, wholeOf(c))));
