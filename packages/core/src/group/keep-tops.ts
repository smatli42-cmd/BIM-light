// Přenos změny mezi instancemi skupiny v různých podlažích (RD-58): vršek „podlaží + N“ nebo k desce mimo
// skupinu platí jen v podlaží, kde byl zadán – v kopii z něj je pevná výška. Nezměnil-li příkaz výšku ve
// zdroji, nechá si nástupce v cíli vršek, jaký měl předchůdce; jinak by úprava kopie vazbu originálu zrušila.
import type { Id } from '../ids/index.ts';
import { nearestOnPath } from '../geometry/nearest.ts';
import { heightError } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { itemOf, itemStorey, updateItems } from '../rules/items.ts';
import { bindingOf, withTop } from '../transform/storey-copy.ts';

type Pair = readonly [Id, Id, Id];

/** Nová část stěny zdroje rozdělené příkazem patří ke stěně, na jejíž původní dráze leží (týž předchůdce v cíli). */
export function splitPairs(
  before: Model,
  prev: Model,
  now: readonly Id[],
  fresh: readonly Id[],
  pairs: readonly Pair[],
): Pair[] {
  const known = new Set(pairs.map(([source]) => source));
  return now.flatMap((id, i) => {
    const [part, to] = [prev.elements[id], fresh[i]];
    if (part?.category !== 'wall' || known.has(id) || before.elements[id] || !to) return [];
    const origin = pairs.find(([source]) => {
      const [was, is] = [before.elements[source], prev.elements[source]];
      if (was?.category !== 'wall' || is?.category !== 'wall') return false;
      if (JSON.stringify(is.height) !== JSON.stringify(part.height) || is.path === was.path) return false;
      return [part.path.start, part.path.end].every((p) => nearestOnPath(was.path, p).distance < 1);
    });
    return origin ? [[origin[0], origin[1], to] as const] : [];
  });
}

/** `pairs` = [prvek zdroje, předchůdce v cíli, nástupce v cíli]; `before` před příkazem, `prev` před přenosem. */
export function keepTops(before: Model, prev: Model, m: Model, pairs: readonly Pair[]): Model {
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
