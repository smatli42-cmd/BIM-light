// Řez a pohled (fasáda) v pracovním okně (pokyn uživatele 2026-11-27, jako 3D pohled): Obsah, dvojklik na
// značku řezu i „Otevřít řez“ ukážou řez v okně, ve kterém se pracuje, místo půdorysu; podlaží z Obsahu
// vrátí do okna půdorys (windows.ts). Okno si drží jen odkaz na řez, kresba se počítá z modelu.
import type { Id, RoomElevation, Section, Sheet, View } from '@bim-light/core';
import { is3DFocused } from '../view3d/state.ts';
import type { Session } from './session.ts';
import { showSettings } from './schedule-settings.ts';
import { leave3D } from './windows.ts';
import { currentTab, showPlanTab } from './tabs.ts';

/** Řez, který okno ukazuje (smazaný řez = zase půdorys). */
export function windowSection(s: Session, index: number): Section | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return (t?.kind === 'section' && s.model.sections[t.id]) || null;
}

/** Situace, kterou okno ukazuje (smazaná = zase půdorys). */
export function windowSite(s: Session, index: number): View | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return (t?.kind === 'site' && s.model.views[t.id]) || null;
}

/** Pohled z tabulky pohledů, který aktivní okno ukazuje: situace, jinak půdorys. */
export const shownView = (s: Session): View => windowSite(s, s.active) ?? s.view;

/** Co aktivní okno ukazuje daného druhu, pokud se nepracuje ve 3D (zvýraznění v Obsahu). */
export function activeTabOf(
  s: Session,
  kind: 'plan' | 'site' | 'section' | 'schedule' | 'roomElevation' | 'sheet',
): Id | null {
  const w = s.windows[s.active];
  if (!w || is3DFocused(s)) return null;
  const t = currentTab(s, w);
  return t.kind === kind ? t.id : null;
}

/** Řez v aktivním okně (zvýraznění v Obsahu). */
export const activeSectionId = (s: Session): Id | null => activeTabOf(s, 'section');

/** Otevře řez v okně, ve kterém se pracuje (místo 3D okna se vrátí pracovní okno). */
export function openSection(s: Session, id: Id) {
  if (!s.model.sections[id]) return;
  leave3D(s, s.viewId);
  s.menu = null;
  showPlanTab(s, s.active, { kind: 'section', id });
}

/** Otevře výkaz / výpis v okně, ve kterém se pracuje (záložka okna, dříve dialog). */
export function openSchedule(s: Session, id: Id) {
  if (!s.model.schedules[id]) return;
  showSettings(s, s.active, id, false);
  leave3D(s, s.viewId);
  s.menu = null;
  showPlanTab(s, s.active, { kind: 'schedule', id });
}

/** Otevře výkaz rovnou s nastavením vedle tabulky (sloupce, filtr). */
export function openScheduleSettings(s: Session, id: Id) {
  openSchedule(s, id);
  showSettings(s, s.active, id, true);
}

/** Otevře rozvinutý pohled místnosti (výkres obkladu) v okně, ve kterém se pracuje. */
export function openRoomElevation(s: Session, id: Id) {
  if (!s.model.roomElevations[id]) return;
  leave3D(s, s.viewId);
  s.menu = null;
  showPlanTab(s, s.active, { kind: 'roomElevation', id });
}

/** Otevře editor skříně v okně, ve kterém se pracuje (navrh-editor-skrine 2.1). */
export function openCabinetEditor(s: Session, id: Id) {
  if (!s.model.cabinets?.[id]) return;
  leave3D(s, s.viewId);
  s.menu = null;
  // Vlastnosti v editoru patří vybrané skříni (výběr dílce, info box).
  s.selection.only('cabinetIds', [id]);
  showPlanTab(s, s.active, { kind: 'cabinet', id });
}

/** Skříň, jejíž editor okno ukazuje (smazaná skříň = zase půdorys / řez); v sestavě její otevřený kus. */
export function windowCabinet(s: Session, index: number): Id | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  if (t?.kind === 'assembly')
    return w?.cabinetEditorId && s.model.cabinets?.[w.cabinetEditorId] ? w.cabinetEditorId : null;
  return t?.kind === 'cabinet' && s.model.cabinets?.[t.id] ? t.id : null;
}

/** Ukazuje některé okno editor skříně `id`? */
export const editorOpenFor = (s: Session, id: Id): boolean =>
  s.windows.some((_, i) => windowCabinet(s, i) === id);

/** Rozvinutý pohled, který okno ukazuje (smazaný = zase půdorys / řez). */
export function windowRoomElevation(s: Session, index: number): RoomElevation | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return (t?.kind === 'roomElevation' && s.model.roomElevations[t.id]) || null;
}

/** Výkaz, který okno ukazuje (výkaz má přednost před řezem). */
export function windowSchedule(s: Session, index: number): string | null {
  const id = s.windows[index]?.scheduleId;
  return id && s.model.schedules[id] ? id : null;
}

/** Otevře výkres (list s razítkem, výkresy V2) v okně, ve kterém se pracuje. */
export function openSheet(s: Session, id: Id) {
  if (!s.model.sheets[id]) return;
  leave3D(s, s.viewId);
  s.menu = null;
  showPlanTab(s, s.active, { kind: 'sheet', id });
}

/** Výkres, který okno ukazuje (smazaný = zase to, co bylo pod ním). */
export function windowSheet(s: Session, index: number): Sheet | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return (t?.kind === 'sheet' && s.model.sheets[t.id]) || null;
}
