// Dočasné skrytí / izolace v okně (Revit „Dočasně skrýt / izolovat“ HH / HI / HR, Archicad „Skrýt
// vybrané“ / „Zobrazit jen výběr“): stav pohledu (půdorys, řez, 3D), ne změna prvků. Jen zobrazení –
// napojení, ořezy stěn střechou a výpočty se počítají z celého modelu (skrytá střecha stěny dál ořízne).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { hostIdsOf, itemOf } from '../rules/items.ts';

/** `hide` = tyto prvky skrýt; `isolate` = ukázat jen tyto prvky. */
export interface TempVisibility {
  readonly mode: 'hide' | 'isolate';
  readonly elementIds: readonly Id[];
}

/** Podle čeho se položka v pohledu skrývá: její „vlastníci“ a zda ji izolace jiných prvků nechá být. */
interface HideRule {
  readonly owners: readonly Id[];
  readonly stays: boolean;
}

const NO_RULE: HideRule = { owners: [], stays: true };

/** Pravidlo skrývání podle registru druhů (sloupec `viewHide`); neznámé id nebo druh bez kresby = bez vlastníků. */
function hideRule(model: Model, id: Id): HideRule {
  const it = itemOf(model, id);
  const hide = it ? rulesFor(it.kind).viewHide : 'never';
  if (!it || hide === 'never') return NO_RULE;
  return { owners: hide === 'host' ? [id, ...hostIdsOf(it)] : [id], stays: hide === 'stay' };
}

/**
 * Prvky, podle kterých se řídí viditelnost položky: každý druh z registru sám sobě (stěna, deska, schodiště,
 * zábradlí, elektro, kóta, 2D kresba…), otvor ve stěně navíc hostiteli, otvor v deskách deskám, značka stěně
 * (revize 34-2). Neznámé id a druh bez vlastní kresby (krov, skupina) = [].
 */
export const tempOwners = (model: Model, id: Id): readonly Id[] => hideRule(model, id).owners;

/** Jde prvek v pohledu skrýt nebo izolovat? (Existuje a má v pohledu vlastní kresbu.) */
export const isHideable = (model: Model, id: Id): boolean => tempOwners(model, id).length > 0;

/**
 * Ukáže dočasný stav okna položku `id`? Skrytí platí pro každý druh; skrytý hostitel skryje i své otvory,
 * izolovaný hostitel je ukáže. Izolace nechá volné anotace (kóty, 2D kresba, značky řezů – nejsou to prvky
 * stavby); položky bez vlastní kresby zůstanou vždy.
 */
export function tempShows(model: Model, temp: TempVisibility | null | undefined, id: Id): boolean {
  if (!temp) return true;
  const rule = hideRule(model, id);
  if (rule.owners.length === 0) return true;
  const set = new Set(temp.elementIds);
  const hit = rule.owners.some((x) => set.has(x));
  return temp.mode === 'hide' ? !hit : hit || rule.stays;
}

/** Zůstane položka `id` v pohledu, který ukazuje jen prvky `only`? (Stejně jako při izolaci.) */
export function annotationStays(model: Model, only: ReadonlySet<Id>, id: Id): boolean {
  const rule = hideRule(model, id);
  return rule.stays || rule.owners.some((x) => only.has(x));
}

/** Další stav po „skrýt“: přidá do skrytých; v izolaci je z izolovaných odebere (jako Revit HH). */
export function tempHide(temp: TempVisibility | null | undefined, ids: readonly Id[]): TempVisibility | null {
  if (temp?.mode === 'isolate') {
    const gone = new Set(ids);
    const left = temp.elementIds.filter((x) => !gone.has(x));
    return left.length ? { mode: 'isolate', elementIds: left } : null;
  }
  const all = [...new Set([...(temp?.elementIds ?? []), ...ids])];
  return all.length ? { mode: 'hide', elementIds: all } : null;
}

/** Další stav po „izolovat“: ukázat jen tyto prvky (předchozí dočasný stav se nahradí). */
export const tempIsolate = (ids: readonly Id[]): TempVisibility | null =>
  ids.length ? { mode: 'isolate', elementIds: [...new Set(ids)] } : null;
