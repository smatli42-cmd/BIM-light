// Přenos změny mezi instancemi skupiny v různých podlažích (RD-58): vršek „podlaží + N“ nebo k desce mimo
// skupinu platí jen v podlaží, kde byl zadán – v kopii z něj je pevná výška. Nezměnil-li příkaz výšku ve
// zdroji, nechá si nástupce v cíli vršek, jaký měl předchůdce; jinak by úprava kopie vazbu originálu zrušila.
import type { Id } from '../ids/index.ts';
import { heightError } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { itemOf, itemStorey, updateItems } from '../rules/items.ts';
import { bindingOf, withTop } from '../transform/storey-copy.ts';

/** `pairs` = [prvek zdroje, předchůdce v cíli, nástupce v cíli]; `before` před příkazem, `prev` před přenosem. */
export function keepTops(
  before: Model,
  prev: Model,
  m: Model,
  pairs: readonly (readonly [Id, Id, Id])[],
): Model {
  const top = (model: Model, id: Id) => {
    const it = itemOf(model, id);
    return it && bindingOf(it)?.top;
  };
  const storey = (model: Model, id: Id) => {
    const it = itemOf(model, id);
    return it && itemStorey(model, it);
  };
  const olds = new Set(pairs.map(([, old]) => old));
  const kept = new Map(
    pairs.flatMap(([source, old, to]) => {
      const was = top(prev, old);
      if (!was || was.kind === 'height' || (was.kind === 'slab' && olds.has(was.slabId))) return [];
      if (storey(prev, source) === storey(prev, old)) return [];
      return JSON.stringify(top(before, source)) === JSON.stringify(top(prev, source))
        ? [[to, was] as const]
        : [];
    }),
  );
  return updateItems(m, kept.keys(), (it) => {
    const [h, was] = [bindingOf(it), kept.get(it.id)];
    return h && was && !heightError(m, { ...h, top: was }) ? withTop(it, was) : it.record;
  });
}
