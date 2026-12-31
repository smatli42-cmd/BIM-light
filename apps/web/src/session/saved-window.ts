// Ukazuje okno uložený pohled? (pokyn uživatele 2026-12-31: „chci mít jasně zobrazené, že se nacházím v pohledu a ne
// v projektu“.) Jedno místo pro všechny druhy: uložený pohled je to, co je v Obsahu › Pohledy – půdorys, základy,
// strop a situace (`saved`), řez, fasáda, výkres místnosti a 3D (`inViews`, i pohledy výkresu kusu).
import { workingViewOf, type Id, type Model } from '@bim-light/core';
import { flag } from '../flags.ts';
import { groupUi } from './groups.ts';
import type { Session } from './session.ts';
import { openStorey } from './sets.ts';
import type { ViewTab } from './tabs.ts';
import { activate } from './windows.ts';

export interface SavedWindow {
  readonly name: string;
  /** Podlaží, jehož pracovní okno pohled zastupuje; null = druh bez pracovního okna. */
  readonly storeyId: Id | null;
}

/** Uložený pohled záložky, nebo null (pracovní okno, výkres, výkaz, editor). */
export function savedWindowOf(m: Model, t: Pick<ViewTab, 'kind' | 'id'>): SavedWindow | null {
  if (t.kind === 'plan' || t.kind === 'site') {
    const v = m.views[t.id];
    if (!v?.saved) return null;
    const work = v.kind === undefined && workingViewOf(m, v.storeyId);
    return { name: v.name, storeyId: work ? v.storeyId : null };
  }
  const v =
    t.kind === 'section'
      ? m.sections[t.id]
      : t.kind === 'roomElevation'
        ? m.roomElevations[t.id]
        : t.kind === '3d'
          ? m.views3d[t.id]
          : undefined;
  return v?.inViews ? { name: v.name, storeyId: null } : null;
}

/** Co okno označí rámečkem; úprava skupiny má vlastní rámeček a štítek, má přednost. */
export const framedView = (s: Session, t: Pick<ViewTab, 'kind' | 'id'>): SavedWindow | null =>
  flag('ramecek-pohledu') && !groupUi(s).edit ? savedWindowOf(s.model, t) : null;

/** Klik na štítek: okno `index` přejde do pracovního okna podlaží (jako ← Pracovní okno v info boxu). */
export function leaveSavedView(s: Session, index: number, storeyId: Id) {
  activate(s, index);
  openStorey(s, storeyId);
}
