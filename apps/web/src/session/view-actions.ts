// Akce uloženého pohledu (návrh ovládání pohledů, body 1–3; vzor prohlížeč projektu Revitu): nový pohled z okna,
// Duplikovat, Smazat. Model mění jen příkazy jádra (view.save, view.delete); otevření je stav obrazovky.
import { viewSheets, workingViewOf, type Id } from '@bim-light/core';
import type { Session } from './session.ts';
import { currentTab, showPlanTab } from './tabs.ts';
import { openInActive } from './windows.ts';
import { openRoomElevation, openSection } from './section-windows.ts';

/** Pohled, jehož název se po založení hned přepisuje v Obsah › Pohledy (dokud je otevřený). */
let renaming: Id | null = null;

/**
 * Má řádek pohledu `id` začít přepisem názvu? Jen jednou a jen dokud je právě založený pohled otevřený: otevře-li
 * se jiný pohled dřív, než se řádek ukázal (jiná záložka Obsahu, hledání), přepis se zapomene.
 */
export function takeRename(s: Session, id: Id): boolean {
  if (renaming && s.view.id !== renaming) renaming = null;
  if (renaming !== id) return false;
  renaming = null;
  return true;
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

/**
 * + Nový pohled z okna: kopie toho, co aktivní okno ukazuje (Revit Duplicate View) – půdorys (pracovní okno
 * i uložený pohled) jako uložený pohled, řez / pohled jako řez „Řez A (2)“, výkres místnosti jako výkres
 * místnosti (připomínka uživatele 2026-12-13: z okna řezu vznikal půdorys). Kopie se hned otevře.
 */
export function newViewFromWindow(s: Session): Id | null {
  const w = s.windows[s.active];
  const t = w ? currentTab(s, w) : null;
  if (t?.kind === 'section') return copyOpen(s, 'section.duplicate', { sectionId: t.id }, openSection);
  if (t?.kind === 'roomElevation')
    return copyOpen(s, 'roomElevation.duplicate', { roomElevationId: t.id }, openRoomElevation);
  if (t && t.kind !== 'plan') {
    s.toast('Nový pohled z okna jde z půdorysu, řezu nebo výkresu místnosti.', 'bad');
    return null;
  }
  return duplicateView(s, t?.id ?? s.view.id);
}

/** Kopie řezu / výkresu místnosti příkazem z registru (jako AI) a otevření v aktivním okně. */
function copyOpen(s: Session, cmd: string, params: object, open: (s: Session, id: Id) => void): Id | null {
  const r = s.run(cmd, params);
  const id = r.ok ? r.created[0] : undefined;
  if (id) open(s, id);
  return id ?? null;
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
  const work = workingViewOf(s.model, v.storeyId);
  s.windows.forEach((w, i) => {
    if (!work || w.viewId !== viewId) return;
    if (currentTab(s, w).kind === 'plan') showPlanTab(s, i, { kind: 'plan', id: work.id });
    else w.viewId = work.id;
  });
  return s.run('view.delete', { viewId }).ok;
}
