// Otevřená úroveň vybraného podhledu (návrh podhledů P3): stránka úrovně v panelu, tah v půdorysu, šipky a Delete
// pracují s ní. Stav rozhraní mimo model; model mění jen příkazy ceiling.*Level.
import { BASE_LEVEL, type Ceiling, type Id } from '@bim-light/core';
import { openEdgeOf, plainEdge } from './ceiling-edge.ts';
import { deleteCeilings } from './ceiling-state.ts';
import { setCeilingTab } from './ceiling-tab.ts';
import type { LevelPick as Page } from './selection.ts';
import type { Session } from './session.ts';

/** Otevřená úroveň podhledu; null = panel ukazuje celý podhled (i když úroveň mezitím zmizela). */
export function openLevelOf(s: Session, c: Ceiling): Id | null {
  const page = s.selection.level;
  if (page?.ceilingId !== c.id) return null;
  const { levelId } = page;
  return levelId === BASE_LEVEL || c.levels?.some((l) => l.id === levelId) ? levelId : null;
}

export function openLevel(s: Session, ceilingId: Id, levelId: Id | null) {
  s.selection.level = levelId ? { ceilingId, levelId } : null;
  if (levelId) s.changed();
  else setCeilingTab(s, 'add');
}

/** Jediný vybraný podhled a jeho otevřená úroveň; null = žádná otevřená není. */
export function openLevelPage(s: Session): Page | null {
  const c = s.model.ceilings[s.selection.sole('ceilingIds') ?? ''];
  const levelId = c && openLevelOf(s, c);
  return c && levelId ? { ceilingId: c.id, levelId } : null;
}

/** Úroveň, kterou jde posunout nebo smazat samotnou (základní je celý podhled). */
export function ownLevelPage(s: Session): Page | null {
  const page = openLevelPage(s);
  return page && page.levelId !== BASE_LEVEL ? page : null;
}

/** Smazání z panelu: základní úroveň je celý podhled. */
export function deleteLevel(s: Session, page: Page) {
  if (page.levelId === BASE_LEVEL) return deleteCeilings(s, [page.ceilingId]);
  if (!s.run('ceiling.deleteLevel', page).ok) return;
  openLevel(s, page.ceilingId, null);
  s.toast('Úroveň je smazaná. Zpět ji vrátí.');
}

/** Delete u otevřené úrovně smaže jen ji, u otevřené hrany ji vrátí na obyčejnou; true = zpracováno. */
export function deleteOpenLevel(s: Session): boolean {
  const c = s.model.ceilings[s.selection.sole('ceilingIds') ?? ''];
  const edge = c && openEdgeOf(s, c);
  if (edge) {
    plainEdge(s, edge);
    return true;
  }
  const page = ownLevelPage(s);
  if (page) deleteLevel(s, page);
  return !!page;
}
