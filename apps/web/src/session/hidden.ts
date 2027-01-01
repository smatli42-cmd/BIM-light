// Trvalé skrytí v pohledu (Revit „Skrýt v pohledu – prvky“, „Odkrýt prvek“): jen příkazy jádra
// view.hideElements / view.unhideElements (stejné jako pro AI) na okno, ve kterém se pracuje.
// Dočasné skrytí (Alt+H / Alt+I, tyrkysový rámeček) je zvlášť v temporary.ts.
import { hiddenBySet, itemOf, kindName, type Id } from '@bim-light/core';
import type { Session } from './session.ts';
import { activeViewId, selectedElements } from './temporary.ts';
import { windowSet } from './window-set.ts';

/** Trvale skryté prvky pohledu (půdorys, řez, 3D); [] = nic. */
export function hiddenIn(s: Session, viewId: Id): readonly Id[] {
  const m = s.model;
  return (m.views[viewId] ?? m.views3d[viewId] ?? m.sections[viewId])?.hiddenElements ?? [];
}

/** Skrýt vybrané v pohledu (trvale, pohled si to pamatuje), případně i všechny stejného typu; výběr se zruší. */
export function hideInView(s: Session, viewId = activeViewId(s), sameType = false): boolean {
  const ids = selectedElements(s);
  if (!ids.length) return false;
  const ok = s.run('view.hideElements', { viewId, elementIds: ids, ...(sameType && { sameType }) }).ok;
  if (ok) s.selection.clear();
  return ok;
}

/** Odkrýt prvky v pohledu; bez `ids` všechny. */
export function unhideInView(s: Session, viewId: Id, ids?: readonly Id[]): boolean {
  if (!hiddenIn(s, viewId).length) return false;
  return s.run('view.unhideElements', ids ? { viewId, elementIds: [...ids] } : { viewId }).ok;
}

/** Popis skrytých prvků pro seznam „Odkrýt“: název druhu z registru a pořadí v druhu (Střecha 1, Schodiště 2…). */
export const hiddenLabels = (s: Session, viewId: Id) => labelsOf(s, hiddenIn(s, viewId));

function labelsOf(s: Session, ids: readonly Id[]): { id: Id; label: string }[] {
  const count: Record<string, number> = {};
  return ids.map((id) => {
    const it = itemOf(s.model, id);
    const name = it ? kindName(it.kind)[0] : 'Smazaný prvek';
    count[name] = (count[name] ?? 0) + 1;
    return { id, label: `${name} ${count[name]}` };
  });
}

export interface SetHiddenInfo {
  readonly styleId: Id;
  readonly name: string;
  /** Prvky, které sada skrývá ve všech svých pohledech. */
  readonly ids: readonly Id[];
  readonly labels: () => { id: Id; label: string }[];
}

/** Sada okna; výkres obkladu ne – kreslí celou místnost a ručně se v něm nic neskrývá (skrytí patří půdorysu pod ním). */
function setOfWindow(s: Session): Id | undefined {
  const ws = windowSet(s);
  return ws?.kind === 'roomElevation' ? undefined : ws?.view.styleId;
}

/** Co skrývá sada (výchozí: sada okna, na které se dívám; view/set-hidden.ts); null = okno sadu nemá. */
export function setHidden(s: Session, styleId = setOfWindow(s)): SetHiddenInfo | null {
  if (!styleId) return null;
  const ids = hiddenBySet(s.model, styleId);
  return { styleId, name: s.model.display.styles[styleId]?.name ?? '', ids, labels: () => labelsOf(s, ids) };
}

/** Skrýt vybrané v sadě okna: zmizí ve všech jejích pohledech; výběr se zruší. */
export function hideInSet(s: Session, sameType = false): boolean {
  const set = setHidden(s);
  const ids = selectedElements(s);
  if (!set || !ids.length) return false;
  const p = { styleId: set.styleId, elementIds: ids, ...(sameType && { sameType }) };
  const ok = s.run('style.hideElements', p).ok;
  if (ok) s.selection.clear();
  return ok;
}

/** Ručně skryté v pohledu uložit do jeho sady. */
export const saveHiddenToSet = (s: Session, viewId: Id): boolean =>
  s.run('style.hideFromView', { viewId }).ok;

/** Odkrýt, co skrývá sada; bez `ids` všechno. */
export const unhideInSet = (s: Session, styleId: Id, ids?: readonly Id[]): boolean =>
  s.run('style.unhideElements', ids ? { styleId, elementIds: [...ids] } : { styleId }).ok;
