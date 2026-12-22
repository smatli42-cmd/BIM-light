// Kolik typů skladbu sdílí – editor podle toho nabízí „Jen pro tento typ“ (composition.makeOwn).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofTypeUsers } from '../roof/queries.ts';
import { slabTypeUsers } from '../slab/queries.ts';
import { compositionUsers } from './store.ts';

/** Kolik typů (stěn, desek a střech) skladbu používá. */
export const compositionUserCount = (m: Model, id: Id): number =>
  compositionUsers(m, id).length + slabTypeUsers(m, id).length + roofTypeUsers(m, id).length;
