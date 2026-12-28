// Trvalé skrytí v pohledu (Revit „Skrýt v pohledu – prvky“, „Odkrýt prvek“): jen příkazy jádra
// view.hideElements / view.unhideElements (stejné jako pro AI) na okno, ve kterém se pracuje.
// Dočasné skrytí (Alt+H / Alt+I, tyrkysový rámeček) je zvlášť v temporary.ts.
import { itemOf, kindName, type Id } from '@bim-light/core';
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

/** Popis skrytých prvků pro seznam „Odkrýt“: název druhu z registru a pořadí v druhu (Střecha 1, Schodiště 2…). */
export function hiddenLabels(s: Session, viewId: Id): { id: Id; label: string }[] {
  const count: Record<string, number> = {};
  return hiddenIn(s, viewId).map((id) => {
    const it = itemOf(s.model, id);
    const name = it ? kindName(it.kind)[0] : 'Smazaný prvek';
    count[name] = (count[name] ?? 0) + 1;
    return { id, label: `${name} ${count[name]}` };
  });
}
