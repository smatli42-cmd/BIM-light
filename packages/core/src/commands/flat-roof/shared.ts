// Společné pro příkazy ploché střechy (plocha-strecha P1, P3).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Slab } from '../../slab/types.ts';
import { slabOf } from '../slab/shared.ts';
import { fail } from '../types.ts';

/** Deska s funkcí Střecha (vpusť a spád jinam nepatří). */
export function roofSlabOf(m: Model, id: Id): Slab {
  const s = slabOf(m, id);
  if (s.slabFunction !== 'roof')
    fail('invalid', 'Spád a vpusti má jen deska s funkcí Střecha (slab.update slabFunction: roof)');
  return s;
}
