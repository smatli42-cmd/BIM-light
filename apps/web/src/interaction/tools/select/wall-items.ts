// Kóty a vyrovnání stěny společné pro info box a pravé tlačítko (kontrola-menu 3): jen volby, které na stěnu
// jdou – kóta celé stěny u kolmých konců, vyrovnání a kóty poloměru a tětivy u obloukové stěny.
import { allWalls, findWall, type Id } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { MenuItem } from '../../../session/ui-state.ts';

export interface WallItem extends MenuItem {
  readonly id: 'dim' | 'dim-walls' | 'straighten' | 'radius' | 'chord';
}

/** Okótovat celou stěnu: jen otvory, nebo i šířky všech stěn (pokyn uživatele 2026-11-26). */
export function wholeWallItems(s: Session, wallId: Id): WallItem[] {
  const item = (id: WallItem['id'], label: string, walls: boolean): WallItem[] => {
    const params = { wallId, side: 'opp', viewId: s.viewId, walls };
    if (!s.editor.preview('dimension.wholeWall', params)) return [];
    return [{ id, label, action: () => s.run('dimension.wholeWall', params) }];
  };
  return [
    ...item('dim', 'Okótovat celou stěnu', false),
    ...item('dim-walls', 'Okótovat celou stěnu se všemi stěnami', true),
  ];
}

/** Vybere na podlaží všechny stěny téhož typu. */
export function selectSameType(s: Session, wallId: Id) {
  const type = findWall(s.model, wallId)?.typeId;
  const same = allWalls(s.model).filter((w) => w.typeId === type && w.storeyId === s.storeyId);
  s.selection.only(
    'wallIds',
    same.map((w) => w.id),
  );
}

const isArc = (s: Session, id: Id) => {
  const w = findWall(s.model, id);
  return w?.path.kind === 'arc' && Math.abs(w.path.bulge) >= 1e-9;
};

export const straightenItems = (s: Session, ids: readonly Id[]): WallItem[] => {
  const wallIds = ids.filter((id) => isArc(s, id));
  if (!wallIds.length) return [];
  return [{ id: 'straighten', label: 'Vyrovnat stěnu', action: () => s.run('wall.straighten', { wallIds }) }];
};

/** Kóta poloměru a tětivy jedné obloukové stěny (Z5). */
export function arcDimItems(s: Session, wallId: Id): WallItem[] {
  if (!isArc(s, wallId)) return [];
  const dim = (measure: 'radius' | 'chord') => () =>
    s.run('dimension.create', { kind: 'length', ref: { wallId, face: 'ref' }, measure, viewId: s.viewId });
  return [
    { id: 'radius', label: 'Kóta poloměru', action: dim('radius') },
    { id: 'chord', label: 'Kóta tětivy', action: dim('chord') },
  ];
}
