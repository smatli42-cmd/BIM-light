// Skříně sestavy, které stojí na podlaze – i na nohách nebo kolečkách (menu nábytku E7).
import { undersideOf } from '../board-job/underside.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { membersByAxis } from './members.ts';
import { plinthGap } from './plinth-gap.ts';
import type { FurnitureAssembly } from './types.ts';

/** Bez stolů, horních skříněk a spotřebičů bez soklu. */
export const standingMembers = (m: Model, a: FurnitureAssembly): Cabinet[] =>
  membersByAxis(m, a).filter(
    (c) =>
      !!c.corpus && c.kind !== 'table' && c.elevation - (undersideOf(c)?.height ?? 0) < 1 && !plinthGap(m, c),
  );
