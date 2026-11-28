// Trvalé skrytí v pohledu (Revit „Skrýt v pohledu – prvky“, „Odkrýt prvek“): jen příkazy jádra
// view.hideElements / view.unhideElements (stejné jako pro AI) na okno, ve kterém se pracuje.
// Dočasné skrytí (Alt+H / Alt+I, tyrkysový rámeček) je zvlášť v temporary.ts.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';
import { activeViewId, selectedElements } from './temporary.ts';

/** Trvale skryté prvky pohledu (půdorys, řez, 3D); [] = nic. */
export function hiddenIn(s: Session, viewId: Id): readonly Id[] {
  const m = s.model;
  return (m.views[viewId] ?? m.views3d[viewId] ?? m.sections[viewId])?.hiddenElements ?? [];
}

/** Skrýt vybrané v pohledu (trvale, pohled si to pamatuje); výběr se zruší. */
export function hideInView(s: Session, viewId = activeViewId(s)): boolean {
  const ids = selectedElements(s);
  if (!ids.length) return false;
  const ok = s.run('view.hideElements', { viewId, elementIds: ids }).ok;
  if (ok) s.selection.clear();
  return ok;
}

/** Odkrýt prvky v pohledu; bez `ids` všechny. */
export function unhideInView(s: Session, viewId: Id, ids?: readonly Id[]): boolean {
  if (!hiddenIn(s, viewId).length) return false;
  return s.run('view.unhideElements', ids ? { viewId, elementIds: [...ids] } : { viewId }).ok;
}

const NAMES: Record<string, string> = {
  wall: 'Stěna',
  slab: 'Deska',
  roof: 'Střecha',
  beam: 'Trám',
  room: 'Místnost',
};

/** Popis skrytých prvků pro seznam „Odkrýt“: kategorie a pořadí v kategorii (Střecha 1, Trám 3…). */
export function hiddenLabels(s: Session, viewId: Id): { id: Id; label: string }[] {
  const count: Record<string, number> = {};
  return hiddenIn(s, viewId).map((id) => {
    const cat = s.model.elements[id]?.category ?? (s.model.rooms[id] ? 'room' : 'opening');
    count[cat] = (count[cat] ?? 0) + 1;
    return { id, label: `${NAMES[cat] ?? 'Otvor'} ${count[cat]}` };
  });
}
