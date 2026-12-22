// Které typy skladbu sdílí – editor podle toho nabízí „Jen pro tento typ“ (composition.makeOwn).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofTypeUsers } from '../roof/queries.ts';
import { slabTypeUsers } from '../slab/queries.ts';
import { compositionUsers } from './store.ts';

/** Typy (stěn, desek a střech), které skladbu používají. */
export const compositionSharers = (m: Model, id: Id): { id: Id; mark: string; name: string }[] =>
  [...compositionUsers(m, id), ...slabTypeUsers(m, id), ...roofTypeUsers(m, id)].map((t) => ({
    id: t.id,
    mark: t.mark,
    name: t.name,
  }));

/** Kolik typů skladbu používá. */
export const compositionUserCount = (m: Model, id: Id): number => compositionSharers(m, id).length;
