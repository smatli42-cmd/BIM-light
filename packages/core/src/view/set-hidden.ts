// Prvky skryté sadou zobrazení (nález z praxe 2026-12-31, zadání 2027-01-01): platí ve všech pohledech s tou sadou,
// i v nových. Seznam leží v projektu vedle sad (`Model.setHidden`), ne v sadě samé: odkazuje na prvky, takže do
// balíčku zobrazení, šablony ani do jiného projektu nejde. Ruční Skrýt v pohledu je zvlášť (hidden.ts) a platí dál.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { itemOf } from '../rules/items.ts';

/** Id sady → skryté prvky. */
export type SetHidden = Readonly<Record<Id, readonly Id[]>>;

const sets = new WeakMap<readonly Id[], ReadonlySet<Id>>();
/** Seznam jako množina; ke stejnému seznamu jen jednou (ptá se každý kreslený prvek). */
export function hiddenSet(ids: readonly Id[]): ReadonlySet<Id> {
  let set = sets.get(ids);
  if (!set) sets.set(ids, (set = new Set(ids)));
  return set;
}

const NONE: readonly Id[] = [];
/** Uložený seznam sady (i s prvky, které mezitím někdo smazal: po Zpět zase platí). */
export const storedSetHidden = (m: Model, styleId: Id | undefined): readonly Id[] =>
  (styleId && m.setHidden?.[styleId]) || NONE;

/** Prvky, které sada opravdu skrývá (smazané se nepočítají). */
export const hiddenBySet = (m: Model, styleId: Id | undefined): readonly Id[] =>
  storedSetHidden(m, styleId).filter((id) => itemOf(m, id));

/** Model se seznamem sady; prázdný seznam i prázdné pole zmizí. */
export function withSetHidden(m: Model, styleId: Id, ids: readonly Id[]): Model {
  const { [styleId]: _was, ...others } = m.setHidden ?? {};
  const next = ids.length ? { ...others, [styleId]: [...new Set(ids)] } : others;
  const { setHidden: _old, ...rest } = m;
  return Object.keys(next).length ? { ...rest, setHidden: next } : rest;
}

/** Nová sada jako kopie skrývá totéž co její předloha. */
export const copySetHidden = (m: Model, from: Id, to: Id): Model =>
  storedSetHidden(m, from).length ? withSetHidden(m, to, storedSetHidden(m, from)) : m;

/** Z prvku `id` vznikl i `next` (rozdělená stěna, čára 2D kresby): kde byl skrytý celek, zůstanou skryté oba díly. */
export function splitHidden(m: Model, id: Id, next: Id): Model {
  const both = (ids: readonly Id[]) => (ids.includes(id) && !ids.includes(next) ? [...ids, next] : ids);
  const each = <T extends { readonly id: Id; readonly hiddenElements?: readonly Id[] }>(
    rec: Readonly<Record<Id, T>>,
  ): Readonly<Record<Id, T>> => {
    const hit = Object.values(rec).filter((v) => v.hiddenElements?.includes(id));
    if (!hit.length) return rec;
    const put = hit.map((v): [Id, T] => [v.id, { ...v, hiddenElements: both(v.hiddenElements ?? []) }]);
    return { ...rec, ...Object.fromEntries(put) };
  };
  const views = { views: each(m.views), views3d: each(m.views3d), sections: each(m.sections) };
  const setHidden =
    m.setHidden && Object.fromEntries(Object.entries(m.setHidden).map(([k, ids]) => [k, both(ids)]));
  return { ...m, ...views, ...(setHidden && { setHidden }) };
}
