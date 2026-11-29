// Trvalé skrytí prvků v pohledu (Revit „Skrýt v pohledu – prvky“, Archicad Skrýt vybrané v uloženém
// pohledu): seznam id v datech pohledu (půdorys, řez, 3D), pohled si ho pamatuje i po zavření okna. Jen
// zobrazení – napojení, ořezy a výpočty se počítají z celého modelu. Dočasné skrytí (Alt+H / Alt+I) je
// zvlášť (temporary.ts); prvek se ukáže, jen když ho nevyřadí ani jedno.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { tempOwners, tempShows, type TempVisibility } from './temporary.ts';
import { isExcluded } from '../group/excluded.ts';

/** Co z pohledu rozhoduje o skrytí prvku. */
export interface ViewVisibility {
  readonly hiddenElements?: readonly Id[] | null;
  readonly temporary?: TempVisibility | null;
}

/** Je položka trvale skrytá v pohledu? Skrytý hostitel skryje i své otvory, skrytá stěna značku. */
export function isHiddenInView(model: Model, hidden: readonly Id[] | null | undefined, id: Id): boolean {
  if (!hidden?.length) return false;
  const set = new Set(hidden);
  return tempOwners(model, id).some((x) => set.has(x));
}

/**
 * Ukáže pohled položku `id`? Ne, když je trvale skrytá, vyřadí ji dočasné skrytí / izolace, nebo je vyloučená
 * z instance skupiny (skupiny-rozbor 8).
 */
export const viewShows = (model: Model, view: ViewVisibility, id: Id): boolean =>
  !isHiddenInView(model, view.hiddenElements, id) &&
  tempShows(model, view.temporary, id) &&
  !isExcluded(model, id);

/** Seznam skrytých po přidání `ids` (bez dvojic, pořadí podle skrývání). */
export const withHidden = (hidden: readonly Id[] | null | undefined, ids: readonly Id[]): Id[] => [
  ...new Set([...(hidden ?? []), ...ids]),
];

/** Seznam skrytých po odkrytí `ids`; undefined = odkrýt vše. */
export function withoutHidden(hidden: readonly Id[] | null | undefined, ids?: readonly Id[]): Id[] {
  if (!ids) return [];
  const gone = new Set(ids);
  return (hidden ?? []).filter((x) => !gone.has(x));
}
