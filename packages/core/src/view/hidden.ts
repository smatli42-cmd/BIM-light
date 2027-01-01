// Trvalé skrytí prvků v pohledu (Revit „Skrýt v pohledu – prvky“, Archicad Skrýt vybrané v uloženém
// pohledu): seznam id v datech pohledu (půdorys, řez, 3D), pohled si ho pamatuje i po zavření okna. Jen
// zobrazení – napojení, ořezy a výpočty se počítají z celého modelu. Dočasné skrytí (Alt+H / Alt+I) je
// zvlášť (temporary.ts); prvek se ukáže, jen když ho nevyřadí ani jedno.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { annotationStays, isHideable, tempOwners, tempShows, type TempVisibility } from './temporary.ts';
import type { ElementKind } from '../rules/cross-rules.ts';
import { itemOf, kindName } from '../rules/items.ts';
import { pieceScope } from '../piece-drawing/scope.ts';
import type { PieceRef } from '../piece-drawing/types.ts';
import { isExcluded } from '../group/excluded.ts';
import { hiddenSet, storedSetHidden } from './set-hidden.ts';

/** Co z pohledu rozhoduje o skrytí prvku. */
export interface ViewVisibility {
  readonly hiddenElements?: readonly Id[] | null;
  /** Sada pohledu: skrývá prvky ve všech svých pohledech (set-hidden.ts). */
  readonly styleId?: Id;
  readonly temporary?: TempVisibility | null;
  readonly piece?: PieceRef;
}

/** Je položka trvale skrytá v pohledu? Skrytý hostitel skryje i své otvory, skrytá stěna značku. */
export function isHiddenInView(model: Model, hidden: readonly Id[] | null | undefined, id: Id): boolean {
  if (!hidden?.length) return false;
  const set = hiddenSet(hidden);
  return tempOwners(model, id).some((x) => set.has(x));
}

/** Skrývá položku sada pohledu? */
export const isHiddenBySet = (model: Model, view: ViewVisibility, id: Id): boolean =>
  isHiddenInView(model, storedSetHidden(model, view.styleId), id);

/**
 * Ukáže pohled položku `id`? Ne, když je trvale skrytá v pohledu nebo v jeho sadě, vyřadí ji dočasné skrytí / izolace, nebo je vyloučená
 * z instance skupiny (skupiny-rozbor 8).
 */
export const viewShows = (model: Model, view: ViewVisibility, id: Id): boolean =>
  !isHiddenInView(model, view.hiddenElements, id) &&
  !isHiddenBySet(model, view, id) &&
  tempShows(model, view.temporary, id) &&
  (!view.piece || pieceShows(model, view.piece, id)) &&
  !isExcluded(model, id);

/** Pohled výkresu kusu ukáže jen kus a volné anotace pohledu. */
const pieceShows = (model: Model, ref: PieceRef, id: Id): boolean => {
  const scope = pieceScope(model, ref);
  return scope.has(id) || annotationStays(model, scope, id);
};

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

/** Proč druh s `viewHide: 'never'` skrýt nejde: nemá v pohledu vlastní kresbu. */
const whyNot = (kind: ElementKind): string =>
  `${kindName(kind)[0]} nemá v pohledu vlastní kresbu – skrývá se přes své členy nebo díly`;

/**
 * Id, která jdou v pohledu skrýt (existují a mají vlastní kresbu – registr druhů, revize 34-2). Když nejde
 * žádné, vrátí důvod: prvek neexistuje, nebo se skrývá jinak (krov přes trámy, skupina přes členy).
 */
export function hideableIds(model: Model, ids: readonly Id[]): { ids: Id[]; reason: string } {
  const ok = ids.filter((id) => isHideable(model, id));
  const other = ids.map((id) => itemOf(model, id)).find((it) => it);
  return { ids: ok, reason: other ? whyNot(other.kind) : 'Žádný ze zadaných prvků neexistuje' };
}
