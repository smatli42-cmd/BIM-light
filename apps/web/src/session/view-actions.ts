// Akce uloženého pohledu (návrh ovládání pohledů, body 1–3; vzor prohlížeč projektu Revitu): nový pohled z okna,
// Duplikovat, Smazat. Model mění jen příkazy jádra (view.save, view.delete); otevření je stav obrazovky.
import { viewSheets, workingViewOf, type GraphicView, type Id } from '@bim-light/core';
import type { Session } from './session.ts';
import { currentTab, showPlanTab } from './tabs.ts';
import { is3DFocused, newView3dFromWindow } from '../view3d/state.ts';
import { openInActive } from './windows.ts';
import { openRoomElevation, openSchedule, openSection } from './section-windows.ts';

/** Pohled nebo výkaz, jehož název se po založení hned přepisuje v Obsahu (dokud je otevřený). */
let renaming: Id | null = null;

/**
 * Má řádek pohledu `id` začít přepisem názvu? Jen jednou a jen dokud je právě založený pohled otevřený: otevře-li
 * se jiný pohled dřív, než se řádek ukázal (jiná záložka Obsahu, hledání), přepis se zapomene.
 */
export function takeRename(s: Session, id: Id): boolean {
  if (renaming && openSavedView(s) !== renaming && openTable(s) !== renaming) renaming = null;
  if (renaming !== id) return false;
  renaming = null;
  return true;
}

/** Uložit jako nový styl… (půdorys, řez, pohled na fasádu): zeptá se na název; pohled styl začne používat. */
export function saveViewAsStyle(s: Session, v: GraphicView & { readonly id: Id }) {
  const style = s.model.display.styles[v.styleId]?.name ?? '';
  const name = window.prompt('Název nové sady', `${style} – ${v.name}`)?.trim();
  if (name) s.run('style.saveFromView', { viewId: v.id, name });
}

/** Duplikovat: kopie pohledu (podlaží, styl, měřítko, úpravy) „<název> (2)“; otevře se a název jde přepsat. */
export function duplicateView(s: Session, viewId: Id): Id | null {
  const r = s.run('view.save', { viewId });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return null;
  openInActive(s, id);
  // Až po otevření: ovládání se překreslí později (Preact dávkuje), řádek pak přepis najde.
  renaming = id;
  return id;
}

/** Duplikovat řez nebo pohled na dům: kopie „<název> (2)“ se otevře (jako u uloženého pohledu). */
export function duplicateSection(s: Session, sectionId: Id) {
  const r = s.run('section.duplicate', { sectionId });
  if (r.ok && r.created[0]) openSection(s, r.created[0]);
}

/** Duplikovat výkaz: kopie „<název> (2)“ se otevře a název jde hned přepsat. */
export function duplicateSchedule(s: Session, scheduleId: Id) {
  const r = s.run('schedule.duplicate', { scheduleId });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return;
  openSchedule(s, id);
  renaming = id;
}

/** Výkaz, který aktivní okno ukazuje. */
function openTable(s: Session): Id | null {
  const w = s.windows[s.active];
  const t = w ? currentTab(s, w) : null;
  return t?.kind === 'schedule' ? t.id : null;
}

/** Duplikovat výkres obkladu: kopie „<název> (2)“ se otevře. */
export function duplicateRoomElevation(s: Session, roomElevationId: Id) {
  const r = s.run('roomElevation.duplicate', { roomElevationId });
  if (r.ok && r.created[0]) openRoomElevation(s, r.created[0]);
}

/**
 * + Nový pohled z okna: kopie toho, co aktivní okno ukazuje (Revit Duplicate View), jedním příkazem jádra
 * organizer.addView › copy (jako AI): půdorys jako uložený pohled, řez / pohled jako „Jižní (2)“, výkres
 * místnosti jako výkres místnosti; řez a výkres místnosti se zařadí mezi Pohledy (připomínky uživatele
 * 2026-12-13: z okna řezu vznikal půdorys; z Jižního se v Pohledech ukázal půdorys střechy). Kopie se otevře.
 * Pracuje-li se ve 3D okně, vznikne 3D pohled s kamerou okna (view3d.create).
 */
export function newViewFromWindow(s: Session): Id | null {
  if (is3DFocused(s)) return newView3dFromWindow(s);
  const w = s.windows[s.active];
  const t = w ? currentTab(s, w) : { kind: 'plan' as const, id: s.view.id };
  const open = OPEN[t.kind];
  if (!open) {
    s.toast('Nový pohled z okna jde z půdorysu, řezu, výkresu místnosti nebo 3D okna.', 'bad');
    return null;
  }
  const kind = t.kind === 'plan' || t.kind === 'site' ? 'view' : t.kind;
  const r = s.run('organizer.addView', { source: { kind, id: t.id }, copy: true });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return null;
  open(s, id);
  if (kind === 'view') renaming = id;
  return id;
}

const OPEN: Partial<Record<string, (s: Session, id: Id) => void>> = {
  plan: openInActive,
  site: openInActive,
  section: openSection,
  roomElevation: openRoomElevation,
};

/** Uložený pohled, který aktivní okno právě ukazuje (ne když je v okně řez, výkres místnosti…). */
export function openSavedView(s: Session): Id | null {
  const w = s.windows[s.active];
  const t = w ? currentTab(s, w) : { kind: 'plan', id: s.view.id };
  return (t.kind === 'plan' || t.kind === 'site') && s.model.views[t.id]?.saved ? t.id : null;
}

/**
 * Smazat uložený pohled. Ptá se jen u pohledu na výkresu (zůstane tam „chybí pohled“, jako Revit); okna, která
 * ho ukazují, se vrátí do pracovního okna jeho podlaží. Jeden krok Zpět.
 */
export function deleteView(s: Session, viewId: Id, ask = (t: string) => window.confirm(t)): boolean {
  const v = s.model.views[viewId];
  if (!v?.saved) return false;
  const sheets = viewSheets(s.model, viewId);
  const where = sheets.join(', ');
  if (sheets.length && !ask(`Pohled „${v.name}“ je na výkresu ${where}. Zůstane tam prázdné místo. Smazat?`))
    return false;
  leaveViews(s, [viewId]);
  return s.run('view.delete', { viewId }).ok;
}

/** Okna, která ukazují rušené pohledy, se vrátí do pracovního okna podlaží. */
export function leaveViews(s: Session, viewIds: readonly Id[]) {
  s.windows.forEach((w, i) => {
    const v = viewIds.includes(w.viewId) ? s.model.views[w.viewId] : undefined;
    const work = v && workingViewOf(s.model, v.storeyId);
    if (!work) return;
    if (currentTab(s, w).kind === 'plan') showPlanTab(s, i, { kind: 'plan', id: work.id });
    else w.viewId = work.id;
  });
}
