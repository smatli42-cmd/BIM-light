// Spotřebič bez soklu (navrh-nozky S10): skříňka bez soklu, ve které je vestavný spotřebič (myčka má vlastní
// nožky a čelo až k podlaze) – společný sokl se v její šířce přeruší.
import type { Cabinet } from '../cabinet/types.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';

export const plinthGap = (m: Model, c: Cabinet): boolean =>
  c.corpus?.plinth === 0 && Object.values(m.items ?? {}).some((it) => slotOf(it)?.cabinetId === c.id);
