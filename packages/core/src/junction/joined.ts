// Stěny napojené na stěnu a klíč jejich výškových pásů pro mezipaměť napojení (základ 24 a 10).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { bandKey } from '../wall/band-mark.ts';
import { isLevelled } from '../wall/band-model.ts';
import type { Wall } from '../wall/types.ts';
import { crossings, endNode, throughNodes } from './nodes.ts';
import { crossOther } from './solve.ts';

/** Stěny, se kterými je stěna napojená (konce, T, kříže). */
export function joinedWalls(model: Model, wall: Wall): Id[] {
  const ids = new Set<Id>();
  for (const end of ['start', 'end'] as const) {
    const n = endNode(model, wall.id, end);
    if (n.kind === 'group') n.arms.forEach((a) => ids.add(a.wallId));
    if (n.kind === 'tee') ids.add(n.hostId);
  }
  for (const n of throughNodes(model, wall.id)) if (n.kind === 'tee') ids.add(n.arm.wallId);
  for (const c of crossings(model, wall.id)) ids.add(crossOther(c, wall.id));
  ids.delete(wall.id);
  return [...ids].filter((id) => model.elements[id]?.category === 'wall');
}

/**
 * Které pásy mají sousedé v této úrovni modelu: táž stěna má v každé úrovni jiné napojení a výsledky se v
 * mezipaměti nesmí přepisovat. Model bez úrovní (stěny s jedním pásem) má klíč prázdný.
 */
export const neighbourBands = (model: Model, wall: Wall): string =>
  isLevelled(model) ? bandKey(...joinedWalls(model, wall).map((id) => model.elements[id] as Wall)) : '';
