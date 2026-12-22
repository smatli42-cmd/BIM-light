// 3D tělesa předmětu (STAV-predmety P1, akceptační list 6): díly šablony v soustavě kusu (natočení, zrcadlení),
// u kvádru `round` válec (J3), rotace a trubka jako síť; materiál podle role typu; role bez materiálu nese jen
// klíč role (barvu dá 3D).
import type { Model } from '../model/types.ts';
import { itemFrame, itemShape } from './frame.ts';
import { itemPlacement } from './mesh-place.ts';
import { shapeSolids, type ShapeSolid } from './shape-solids.ts';
import type { Item } from './types.ts';

export { rectRing, roundRing } from './rings.ts';

export type ItemSolid = ShapeSolid;

export function itemSolids(m: Model, it: Item): ItemSolid[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const mats = m.itemTypes[it.typeId]?.materials ?? {};
  return shapeSolids(s, itemPlacement(itemFrame(m, it, s.width)), {
    key: `item:${it.id}`,
    materialId: (role) => mats[role] ?? null,
    boardId: (role, i) => `${role}:${i}`,
  });
}
