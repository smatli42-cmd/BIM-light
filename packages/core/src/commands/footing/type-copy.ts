// Společné pro příkazy typů základů: kdo typ používá a kopie typu.
import type { Footing, FootingType } from '../../footing/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { freeFootingMark, freeFootingTypeName } from './shared.ts';

/** Základy typu. */
export const usedBy = (m: Model, typeId: Id): Footing[] =>
  Object.values(m.footings).filter((f) => f.typeId === typeId);

/** Kopie typu s volnou značkou a názvem. */
export function copied(m: Model, from: FootingType, newId: IdGenerator): FootingType {
  const { source: _s, ...rest } = from;
  return {
    ...rest,
    id: newId(),
    name: freeFootingTypeName(m, `${from.name} (kopie)`),
    mark: freeFootingMark(m, from.mark),
    parts: from.parts.map((p) => ({ ...p, id: newId() })),
    ...(from.cover && { cover: from.cover.map((l) => ({ ...l, id: newId() })) }),
  };
}
