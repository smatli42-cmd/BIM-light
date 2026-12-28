// Dočasné skrytí / izolace v okně, ve kterém se pracuje (Revit HH / HI / HR, Archicad „Skrýt vybrané“):
// 3D okno, řez, nebo půdorys. Jen příkazy jádra view.hideTemporary / isolateTemporary / resetTemporary
// (stejné jako pro AI); stav je v pohledu, prvky se nemění.
import { itemOf, kindName, type Id, type TempVisibility } from '@bim-light/core';
import { flag } from '../flags.ts';
import { active3d, is3DFocused } from '../view3d/state.ts';
import { shownView, windowSection } from './section-windows.ts';
import type { Session } from './session.ts';

/** Pohled okna, ve kterém se pracuje: 3D pohled, řez v okně, jinak půdorys. */
export function activeViewId(s: Session): Id {
  if (is3DFocused(s)) return active3d(s).id;
  return windowSection(s, s.active)?.id ?? shownView(s).id;
}

/** Dočasný stav pohledu (půdorys, řez, 3D); null = vše. */
export function temporaryOf(s: Session, viewId: Id): TempVisibility | null {
  const m = s.model;
  return (m.views[viewId] ?? m.views3d[viewId] ?? m.sections[viewId])?.temporary ?? null;
}

/**
 * Vybrané prvky pro Skrýt / Izolovat: celý výběr, všechny druhy z registru (revize 04-3). Co v pohledu skrýt
 * nejde (sloupec `viewHide`), vyřadí a vysvětlí jádro – myší se tak stane totéž co příkazem.
 */
export const selectedElements = (s: Session): Id[] => s.selection.ids();

/** Prvky pro akci Skrýt / Izolovat; jen v akci, ne při vykreslení – může vypsat hlášku. */
export function elementsToHide(s: Session): Id[] {
  const ids = selectedElements(s);
  if (flag('rozhrani-drobnosti')) return ids;
  // Bez přepínače kóty a popisy v řezu skrýt nejdou (K5-5); smíšený výběr skryje jen ostatní.
  const rest = ids.filter((id) => !sectionNote(s, id));
  const name =
    ids.length && !rest.length ? kindName(itemOf(s.model, ids[0] as Id)?.kind ?? 'levelDim')[0] : '';
  if (name) s.toast(`${name} je anotace okna řezu – ta skrýt nejde`, 'bad');
  return rest;
}

const sectionNote = (s: Session, id: Id): boolean =>
  !!(s.model.levelDims[id] ?? s.model.sectionDims[id] ?? s.model.compositionTags[id]);

/** Skrýt výběr (Alt+H): vybrané zmizí z okna a výběr se zruší. */
export function hideSelection(s: Session, viewId = activeViewId(s)): boolean {
  const ids = elementsToHide(s);
  if (!ids.length) return false;
  const ok = s.run('view.hideTemporary', { viewId, elementIds: ids }).ok;
  if (ok) s.selection.clear();
  return ok;
}

/** Izolovat výběr (Alt+I): v okně zůstane jen vybrané. */
export function isolateSelection(s: Session, viewId = activeViewId(s)): boolean {
  const ids = elementsToHide(s);
  return ids.length > 0 && s.run('view.isolateTemporary', { viewId, elementIds: ids }).ok;
}

/** Zobrazit vše (Alt+R): zruší dočasné skrytí / izolaci okna; bez dočasného stavu nic (žádný krok Zpět). */
export function resetTemporary(s: Session, viewId = activeViewId(s)): boolean {
  if (!temporaryOf(s, viewId)) return false;
  return s.run('view.resetTemporary', { viewId }).ok;
}

/** Popis dočasného stavu pro rámeček okna (Revit: tyrkysový rámeček „Dočasné skrytí / izolace“). */
export function temporaryLabel(t: TempVisibility | null): string | null {
  if (!t) return null;
  const n = t.elementIds.length;
  return t.mode === 'hide' ? `Dočasně skryto: ${n}` : `Izolováno: ${n}`;
}

/** Klávesy Alt+H / Alt+I / Alt+R; vrací true, když klávesu použil. */
export function temporaryKey(s: Session, key: string, alt: boolean, ctrl: boolean): boolean {
  if (!alt || ctrl) return false;
  const k = key.toLowerCase();
  if (k === 'h') return hideSelection(s) || true;
  if (k === 'i') return isolateSelection(s) || true;
  if (k === 'r') return resetTemporary(s) || true;
  return false;
}
