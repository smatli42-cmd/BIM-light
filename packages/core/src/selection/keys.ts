// Klíče výběru v rozhraní (revize 04-3, 52-2): klíče přesunu a kopie z registru druhů (`SELECTION_KEYS`,
// sloupec `selectionKey`) a jeden klíč navíc pro anotace okna řezu, které se nepřesouvají společnou službou.
// Stejné klíče bere příkaz selection.delete – výběr rozhraní je tedy rovnou jeho parametr.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import { SELECTION_KEYS } from '../transform/types.ts';

/** Výškové kóty, kóty a popisy skladby v okně řezu (druhy s `home: 'section'`). */
export const SECTION_PICK_KEY = 'levelDimIds';

export const PICK_KEYS = [...SELECTION_KEYS, SECTION_PICK_KEY] as const;
export type PickKey = (typeof PICK_KEYS)[number];
/** Výběr po druzích: klíč výběru → id. */
export type PickIds = Partial<Record<PickKey, readonly Id[]>>;

/** Klíč výběru druhu: sloupec `selectionKey`; vybíratelná anotace řezu má společný klíč; jinak null. */
export function pickKeyOfKind(kind: ElementKind): PickKey | null {
  const r = rulesFor(kind);
  return r.selectionKey ?? (r.selectable && r.home === 'section' ? SECTION_PICK_KEY : null);
}

/** Klíč výběru prvku podle id; null = prvek neexistuje, nebo se nevybírá. */
export function pickKeyOf(model: Model, id: Id): PickKey | null {
  const it = itemOf(model, id);
  return it ? pickKeyOfKind(it.kind) : null;
}

/** Rozdělí id libovolných druhů podle klíčů výběru (id bez klíče vynechá). */
export function pickIdsOf(model: Model, ids: readonly Id[]): Partial<Record<PickKey, Id[]>> {
  const out: Partial<Record<PickKey, Id[]>> = {};
  for (const id of ids) {
    const key = pickKeyOf(model, id);
    if (key) (out[key] ??= []).push(id);
  }
  return out;
}
