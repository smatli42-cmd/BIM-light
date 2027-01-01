// Co je pod kurzorem v nástroji Výběr: otvor (má přednost před stěnou) a stěny.
import { allWallGeometry, openingsUnder, selectableWallGeometry, wallsAt, type Id } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';

/** Otvor pod kurzorem má přednost před stěnou, ve které leží (plán stěn Z4). */
export const openingUnder = (s: Session, p: PointerInfo): Id | null => openingsUnderCursor(s, p)[0] ?? null;

/** Všechny otvory pod kurzorem v pořadí přednosti (pro Tab). */
export const openingsUnderCursor = (s: Session, p: PointerInfo): Id[] =>
  s.screen.isolate ? [] : openingsUnder(s.model, s.view, p.world, s.viewport.px(3));

/** Stěny pod kurzorem; izolované popisy = žádné, Odhalit = i skryté (koncepce rozhraní 2 G). */
export function wallsUnder(s: Session, p: PointerInfo): Id[] {
  if (s.screen.isolate) return [];
  const geoms = s.screen.reveal
    ? [...allWallGeometry(s.model, s.storeyId, s.view.cutPlane).values()]
    : selectableWallGeometry(s.model, s.view);
  return wallsAt(geoms, p.world, s.viewport.px(2));
}
