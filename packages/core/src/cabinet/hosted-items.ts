// Spotřebiče a předměty zasazené ve skříni (item/mount-types.ts); vstup výpočtu jsou jen ony, ne všechny předměty.
import type { Id } from '../ids/index.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';

export const hostedItems = (model: Model, cabinetId: Id): readonly Item[] =>
  readValue(model, `hostedItems/${cabinetId}`, (m) =>
    Object.values(m.items ?? {}).filter((it) => slotOf(it)?.cabinetId === cabinetId),
  );
