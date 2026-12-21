// Předmět nástrojem Výběr (volný nábytek P1): klik do obrysu vybere, tažení posune výběr společnou službou
// (selection.move) s přichycením ke stěnám a nábytku; úchopy jsou rohy obrysu (jen přichycení, rozměr se mění v info boxu).
import { itemOutline, snapItemMove, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { edgesFor, SNAP_PX } from './cabinet-ops.ts';

export const ITEM_OPS = {
  /** Posun tažením dorovnaný přichycením ke stěnám, skříním a předmětům (Z3 opravy). */
  snap: (s: Session, ids: Id[], v: Vec2): Vec2 =>
    snapItemMove(s.model, ids, v, s.viewport.px(SNAP_PX), edgesFor(s, ids)),
  ids: (s: Session) => s.selection.of('itemIds'),
  select: (s: Session, id: Id) => s.selection.only('itemIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('itemIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { itemIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (m: Model, id: Id): Vec2[] => {
    const it = m.items[id];
    return it ? itemOutline(m, it) : [];
  },
};

/** Mezerník u vybraného nábytku (předměty a skříně): otočit o 90° kolem společného středu; false = nic. */
export function rotateFurniture(s: Session): boolean {
  const itemIds = s.selection.of('itemIds');
  const cabinetIds = s.selection.of('cabinetIds');
  if (!itemIds.length && !cabinetIds.length) return false;
  s.run('item.rotate90', { itemIds, cabinetIds });
  return true;
}
