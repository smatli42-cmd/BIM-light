// Pracovní okno podlaží a uložené pohledy (koncepce rozhraní, část 4): pracovní okno je pohled s
// `saved: false` (jeden na podlaží), uložené pohledy jdou na výkresy.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { viewFolderName } from '../view-folder/folders.ts';
import type { View } from './types.ts';
import { uniqueName } from '../model/unique-name.ts';

/** Pracovní okno podlaží, nebo null (starý projekt bez něj). */
export const workingViewOf = (m: Model, storeyId: Id): View | null =>
  Object.values(m.views).find((v) => v.storeyId === storeyId && !v.saved) ?? null;

/** Uložené pohledy (případně jen jednoho stylu = sady). */
export const savedViews = (m: Model, styleId?: Id): View[] =>
  Object.values(m.views).filter((v) => v.saved && (styleId === undefined || v.styleId === styleId));

/** Uložené pohledy seřazené podle složky a názvu (seznam Obsah › Pohledy, dotaz view.list). */
export const sortedSavedViews = (m: Model, styleId?: Id): View[] =>
  savedViews(m, styleId).sort(
    (a, b) =>
      viewFolderName(m, a.id).localeCompare(viewFolderName(m, b.id), 'cs') ||
      a.name.localeCompare(b.name, 'cs'),
  );

/** Název, který v projektu ještě není („Půdorys 1.NP“, „Půdorys 1.NP (2)“…). */
export function freeViewName(m: Model, base: string): string {
  return uniqueName(
    Object.values(m.views).map((v) => v.name),
    base,
  );
}
