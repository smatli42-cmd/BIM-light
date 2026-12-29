// Pořadí podlaží v budově a úrovně „podlaží + N“ (základ 12, plán stěn Z3).
// Podlaží jsou seřazená podle výšky úrovně; při shodě podle id (stabilní pořadí).
import type { Id } from '../ids/index.ts';
import type { Model, Storey } from './types.ts';

/** Seřazená podlaží po budovách podle tabulky podlaží (neměnná, změna podlaží = nová); ptá se na ně každá výška. */
const stacks = new WeakMap<Model['storeys'], Map<Id, readonly Storey[]>>();

function sorted(model: Model, buildingId: Id): readonly Storey[] {
  const known = stacks.get(model.storeys) ?? new Map<Id, readonly Storey[]>();
  stacks.set(model.storeys, known);
  const hit = known.get(buildingId);
  if (hit) return hit;
  const stack = Object.values(model.storeys)
    .filter((s) => s.buildingId === buildingId)
    .sort((a, b) => a.elevation - b.elevation || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  known.set(buildingId, stack);
  return stack;
}

/** Podlaží jedné budovy odspodu nahoru. */
export const storeysOf = (model: Model, buildingId: Id): Storey[] => [...sorted(model, buildingId)];

/** Podlaží budovy seřazená a pořadí zadaného podlaží v nich. */
export function storeyStack(model: Model, storeyId: Id): { stack: readonly Storey[]; index: number } {
  const s = model.storeys[storeyId];
  if (!s) throw new Error(`Neznámé podlaží ${storeyId}`);
  const stack = sorted(model, s.buildingId);
  return { stack, index: stack.findIndex((x) => x.id === storeyId) };
}

/**
 * Úroveň „podlaží + N“ nad ±0,000 (mm). N = 0 je úroveň podlaží samotného, N = 1 úroveň podlaží
 * nad ním… Nad nejvyšším podlažím je ještě jedna úroveň: jeho vršek (úroveň + konstrukční výška).
 * Vyšší N, než budova má, vrátí null.
 */
export function storeyLevel(model: Model, storeyId: Id, n: number): number | null {
  const { stack, index } = storeyStack(model, storeyId);
  const target = stack[index + n];
  if (target) return target.elevation;
  const last = stack[stack.length - 1];
  if (last && index + n === stack.length) return last.elevation + last.height;
  return null;
}

/** Nejvyšší N, které ještě má úroveň (počet podlaží nad + vršek budovy). */
export function maxStoreysAbove(model: Model, storeyId: Id): number {
  const { stack, index } = storeyStack(model, storeyId);
  return stack.length - index;
}
