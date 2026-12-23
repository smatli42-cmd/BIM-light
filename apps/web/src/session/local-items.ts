// Rychlé přepínače pohledu ze spodní lišty (koncepce rozhraní 2 G; NZ4): místní úprava položek kresby pohledu
// v aktivním okně – řez, jinak půdorys. Stejný příkaz posílá okno Nastavení zobrazení i AI.
import type { GraphicView, ItemPatches } from '@bim-light/core';
import { shownView, windowSection } from './section-windows.ts';
import type { Session } from './session.ts';

/** Pohled nebo řez, který kreslí aktivní okno. */
export const drawnView = (s: Session): GraphicView & { readonly id: string } =>
  windowSection(s, s.active) ?? shownView(s);

export const setLocalItems = (s: Session, items: ItemPatches) =>
  s.run('display.setItems', { viewId: drawnView(s).id, items });
