// Výška předmětu nebo pracovní desky pro kótu (výkres kusu, řez nábytkem). Tělesa se počítají dlouho a každá kóta řezu
// se na ně ptá při každém překreslení: hodnota platí, dokud se změnily jen kóty, popisky a pohledy (drawn-model.ts).
import type { Id } from '../ids/index.ts';
import { itemSolids } from '../item/solids.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { drawnModel } from '../section/drawn-model.ts';
import { worktopSolids } from '../worktop/solids.ts';
import type { LevelRef } from './types.ts';

interface Range {
  readonly low: number;
  readonly high: number;
}

const ranges = modelMemo(
  () => '',
  () => new Map<Id, Range | null>(),
);

function rangeOf(model: Model, id: Id): Range | null {
  countWork('furnitureLevel');
  const [it, w] = [model.items?.[id], model.worktops?.[id]];
  const solids = it ? itemSolids(model, it) : w ? worktopSolids(model, w) : [];
  let [low, high] = [Infinity, -Infinity];
  for (const x of solids)
    for (const face of x.faces) for (const p of face) [low, high] = [Math.min(low, p.z), Math.max(high, p.z)];
  return low <= high ? { low, high } : null;
}

/** Horní / spodní hrana předmětu nebo pracovní desky (mm k ±0,000); null = prvek není nebo nemá těleso. */
export function furnitureLevel(given: Model, ref: Extract<LevelRef, { kind: 'edge' }>): number | null {
  if (ref.edge === 'axis') return null;
  const model = drawnModel(given);
  const known = ranges(model);
  let range = known.get(ref.elementId);
  if (range === undefined) known.set(ref.elementId, (range = rangeOf(model, ref.elementId)));
  if (!range) return null;
  return Math.round((ref.edge === 'top' ? range.high : range.low) * 10) / 10;
}
